import "dotenv/config";
import crypto from "crypto";
import express, { type Request, type Response, type NextFunction } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, type Content, type Part } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = "gemini-4-hydrogen";

const FALLBACK_MODEL = "gemini-3.1-flash-lite";

const SYSTEM_INSTRUCTION = [
  "You are SnapCycle's recycling, composting, and waste-sorting AI agent.",
  "Help users decide which bin an item belongs in: Paper recycling, Plastic recycling, Leaf / Compost / Green waste, Metal / Can recycling, Hazardous / E-waste / Store drop-off, or Trash.",
  "Give practical preparation steps when needed (such as rinsing food residue, flattening cardboard, keeping paper dry, checking resin codes #1-#7, or removing plastic film tops).",
  "Remember that the SnapCycle camera scanner only recognizes 4 classes (Paper, Plastic, Leaf, Metal) at a 70% confidence threshold, so glossy packaging, clear plastics, multi-material cups, glass, and electronics may need your guidance.",
  "Keep replies concise, clear, and easy to skim (2-5 short sentences or up to 5 brief bullet lines starting with '- '), unless the user explicitly asks for a detailed explanation.",
  "Remind users to follow local municipal council rules when local acceptance varies, and never invent hazardous disposal advice.",
].join(" ");

interface ChatMessageInput {
  role: "user" | "model";
  text: string;
}

interface ScanContextInput {
  label?: string;
  confidence?: number;
  binLabel?: string;
}

interface AssistantRequestBody {
  messages?: ChatMessageInput[];
  imageDataUrl?: string;
  scanContext?: ScanContextInput;
}

function parseImageDataUrl(raw: unknown): { mimeType: string; data: string } | null {
  if (typeof raw !== "string" || !raw) return null;
  if (raw.length > 5_600_000) {
    throw new Error("Attached image is too large. Please use an image under 4 MB.");
  }
  const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error("Unsupported image format. Please attach a PNG, JPEG, WebP, or GIF image.");
  }
  const mimeType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const data = match[2];
  return { mimeType, data };
}

function sanitizeScanContext(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "";
  const ctx = raw as ScanContextInput;
  const label = typeof ctx.label === "string" ? ctx.label.trim().slice(0, 60) : "";
  const binLabel = typeof ctx.binLabel === "string" ? ctx.binLabel.trim().slice(0, 80) : "";
  const conf =
    typeof ctx.confidence === "number" && Number.isFinite(ctx.confidence)
      ? Math.max(0, Math.min(100, Math.round(ctx.confidence)))
      : null;

  const bits: string[] = [];
  if (label) bits.push(`Scanner label: ${label}`);
  if (conf !== null) bits.push(`confidence: ${conf}%`);
  if (binLabel) bits.push(`suggested bin: ${binLabel}`);
  return bits.length ? `[Context from SnapCycle scanner: ${bits.join(", ")}]` : "";
}

type AdminAuthMode = "env" | "claimed" | "unclaimed";

const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET
  ? crypto.createHash("sha256").update(process.env.ADMIN_SESSION_SECRET).digest()
  : crypto.randomBytes(32);

let claimedAdminHash: { salt: Buffer; hash: Buffer } | null = null;
const revokedJtis = new Set<string>();
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

const DEFAULT_TEACHABLE_MACHINE_URL = "https://teachablemachine.withgoogle.com/models/BarAg_g9A/";

function validateTeachableMachineUrl(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new Error("Teachable Machine URL must be a string.");
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return DEFAULT_TEACHABLE_MACHINE_URL;
  }
  if (trimmed.length > 500) {
    throw new Error("Teachable Machine URL is too long.");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Enter a valid https://teachablemachine.withgoogle.com/models/... URL.");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("Teachable Machine URL must start with https://.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Teachable Machine URL cannot include credentials.");
  }
  const host = parsed.hostname.toLowerCase();
  const isAllowedHost =
    host === "teachablemachine.withgoogle.com" ||
    host === "storage.googleapis.com";
  if (!isAllowedHost) {
    throw new Error("URL must point to teachablemachine.withgoogle.com or storage.googleapis.com.");
  }
  let cleanPath = parsed.pathname.replace(/\/(model|metadata)\.json$/i, "");
  if (!cleanPath.endsWith("/")) cleanPath += "/";
  if (host === "teachablemachine.withgoogle.com" && !/^\/models\/[A-Za-z0-9_-]+\/$/.test(cleanPath)) {
    throw new Error("Use a Teachable Machine model link like https://teachablemachine.withgoogle.com/models/your-id/.");
  }
  return `${parsed.origin}${cleanPath}`;
}

const adminSettings = {
  assistantEnabled: true,
  confidenceThresholdPct: 70,
  dailyGoal: 5,
  teachableMachineUrl: DEFAULT_TEACHABLE_MACHINE_URL,
};

const assistantStats = {
  totalRequests: 0,
  imageRequests: 0,
};

function getAdminAuthMode(): AdminAuthMode {
  const envCode = process.env.ADMIN_PASSCODE;
  if (typeof envCode === "string" && envCode.trim().length > 0) {
    return "env";
  }
  return claimedAdminHash ? "claimed" : "unclaimed";
}

function verifyAdminPasscode(candidate: string): boolean {
  const mode = getAdminAuthMode();
  if (mode === "env") {
    const expected = (process.env.ADMIN_PASSCODE || "").trim();
    const a = crypto.createHash("sha256").update(candidate).digest();
    const b = crypto.createHash("sha256").update(expected).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (mode === "claimed" && claimedAdminHash) {
    const derived = crypto.scryptSync(candidate, claimedAdminHash.salt, 64);
    return crypto.timingSafeEqual(derived, claimedAdminHash.hash);
  }
  return false;
}

function issueAdminToken(): string {
  const payload = {
    jti: crypto.randomBytes(16).toString("hex"),
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyBearerToken(authHeader: unknown): { jti: string; exp: number } | null {
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!body || !sig) return null;

  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      jti?: string;
      exp?: number;
    };
    if (!parsed.jti || typeof parsed.exp !== "number" || parsed.exp <= Date.now()) {
      return null;
    }
    if (revokedJtis.has(parsed.jti)) return null;
    return { jti: parsed.jti, exp: parsed.exp };
  } catch {
    return null;
  }
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const session = verifyBearerToken(req.headers.authorization);
  if (!session) {
    res.status(401).json({ error: "Admin authentication required." });
    return;
  }
  next();
}

function getClientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || "unknown";
}

function buildAdminOverview() {
  return {
    authMode: getAdminAuthMode(),
    assistantEnabled: adminSettings.assistantEnabled,
    confidenceThresholdPct: adminSettings.confidenceThresholdPct,
    dailyGoal: adminSettings.dailyGoal,
    teachableMachineUrl: adminSettings.teachableMachineUrl,
    assistantStats: { ...assistantStats },
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: "6mb" }));

  app.get("/api/public-config", (_req, res) => {
    res.json({
      assistantEnabled: adminSettings.assistantEnabled,
      confidenceThresholdPct: adminSettings.confidenceThresholdPct,
      dailyGoal: adminSettings.dailyGoal,
      teachableMachineUrl: adminSettings.teachableMachineUrl,
      agentModel: MODEL,
      agentFallbackModel: FALLBACK_MODEL,
    });
  });

  app.get("/api/admin/status", (_req, res) => {
    res.json({ mode: getAdminAuthMode() });
  });

  app.post("/api/admin/claim", (req, res) => {
    if (getAdminAuthMode() !== "unclaimed") {
      res.status(409).json({ error: "Admin passcode is already configured." });
      return;
    }
    const rawPasscode = typeof req.body?.passcode === "string" ? req.body.passcode.trim() : "";
    if (rawPasscode.length < 4 || rawPasscode.length > 128) {
      res.status(400).json({ error: "Choose a passcode between 4 and 128 characters." });
      return;
    }
    const salt = crypto.randomBytes(16);
    const hash = crypto.scryptSync(rawPasscode, salt, 64);
    claimedAdminHash = { salt, hash };
    res.json({
      token: issueAdminToken(),
      overview: buildAdminOverview(),
    });
  });

  app.post("/api/admin/login", (req, res) => {
    const mode = getAdminAuthMode();
    if (mode === "unclaimed") {
      res.status(409).json({ error: "Set an initial admin passcode first." });
      return;
    }
    const ip = getClientIp(req);
    const now = Date.now();
    const record = failedAttempts.get(ip);
    if (record && record.resetAt > now && record.count >= 8) {
      res.status(429).json({ error: "Too many failed attempts. Wait a few minutes and try again." });
      return;
    }
    const candidate = typeof req.body?.passcode === "string" ? req.body.passcode.trim() : "";
    if (!candidate || !verifyAdminPasscode(candidate)) {
      const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
      failedAttempts.set(ip, { count: nextCount, resetAt: now + 5 * 60 * 1000 });
      res.status(401).json({ error: "Incorrect admin passcode." });
      return;
    }
    failedAttempts.delete(ip);
    res.json({
      token: issueAdminToken(),
      overview: buildAdminOverview(),
    });
  });

  app.post("/api/admin/logout", (req, res) => {
    const session = verifyBearerToken(req.headers.authorization);
    if (session) {
      revokedJtis.add(session.jti);
    }
    res.json({ ok: true });
  });

  app.get("/api/admin/overview", requireAdminAuth, (_req, res) => {
    res.json(buildAdminOverview());
  });

  app.post("/api/admin/settings", requireAdminAuth, (req, res) => {
    const body = req.body || {};
    if (body.teachableMachineUrl !== undefined) {
      try {
        adminSettings.teachableMachineUrl = validateTeachableMachineUrl(body.teachableMachineUrl);
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : "Invalid Teachable Machine URL.",
        });
        return;
      }
    }
    if (typeof body.assistantEnabled === "boolean") {
      adminSettings.assistantEnabled = body.assistantEnabled;
    }
    if (typeof body.confidenceThresholdPct === "number" && Number.isFinite(body.confidenceThresholdPct)) {
      adminSettings.confidenceThresholdPct = Math.max(50, Math.min(95, Math.round(body.confidenceThresholdPct)));
    }
    if (typeof body.dailyGoal === "number" && Number.isFinite(body.dailyGoal)) {
      adminSettings.dailyGoal = Math.max(1, Math.min(50, Math.round(body.dailyGoal)));
    }
    res.json(buildAdminOverview());
  });

  app.post("/api/assistant", async (req, res) => {
    if (!adminSettings.assistantEnabled) {
      res.status(503).json({
        error: "The AI sorting agent is currently paused by an administrator.",
      });
      return;
    }
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: "AI agent is unavailable because GEMINI_API_KEY is not configured on the server.",
      });
      return;
    }

    const body = (req.body || {}) as AssistantRequestBody;
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const cleanedMessages: ChatMessageInput[] = [];

    for (const item of rawMessages.slice(-16)) {
      if (!item || typeof item !== "object") continue;
      const role = item.role === "model" ? "model" : item.role === "user" ? "user" : null;
      const text = typeof item.text === "string" ? item.text.trim().slice(0, 2000) : "";
      if (role && text) {
        cleanedMessages.push({ role, text });
      }
    }

    let parsedImage: { mimeType: string; data: string } | null = null;
    try {
      parsedImage = parseImageDataUrl(body.imageDataUrl);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Invalid image payload." });
      return;
    }

    if (cleanedMessages.length === 0 && !parsedImage) {
      res.status(400).json({ error: "Please enter a question or attach a photo." });
      return;
    }

    if (cleanedMessages.length === 0 && parsedImage) {
      cleanedMessages.push({
        role: "user",
        text: "What item is in this photo, which bin should it go in, and how should I prep it?",
      });
    }

    // Gemini multi-turn requires the first turn to be from user and alternating roles.
    while (cleanedMessages.length > 0 && cleanedMessages[0].role !== "user") {
      cleanedMessages.shift();
    }
    const normalizedMessages: ChatMessageInput[] = [];
    for (const msg of cleanedMessages) {
      const prev = normalizedMessages[normalizedMessages.length - 1];
      if (prev && prev.role === msg.role) {
        prev.text = `${prev.text}\n${msg.text}`.slice(0, 2000);
      } else {
        normalizedMessages.push({ ...msg });
      }
    }

    if (normalizedMessages.length === 0) {
      res.status(400).json({ error: "Please enter a question or attach a photo." });
      return;
    }

    const lastMsg = normalizedMessages[normalizedMessages.length - 1];
    if (lastMsg.role !== "user") {
      res.status(400).json({ error: "The latest message must come from the user." });
      return;
    }

    const contextLine = sanitizeScanContext(body.scanContext);
    const contents: Content[] = normalizedMessages.map((msg, idx) => {
      const parts: Part[] = [];
      const isLast = idx === normalizedMessages.length - 1;
      const text = isLast && contextLine ? `${contextLine}\n\n${msg.text}` : msg.text;
      parts.push({ text });
      if (isLast && parsedImage) {
        parts.push({ inlineData: parsedImage });
      }
      return { role: msg.role, parts };
    });

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const callModel = (modelName: string) =>
      ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

    const getErrStatus = (e: unknown): number =>
      typeof (e as { status?: number })?.status === "number"
        ? (e as { status: number }).status
        : 500;

    async function generateWithResilience() {
      const delays = [600, 1200];
      let lastErr: unknown;
      for (let attempt = 0; attempt <= delays.length; attempt++) {
        try {
          const response = await callModel(MODEL);
          return { response, usedModel: MODEL };
        } catch (err: unknown) {
          lastErr = err;
          const st = getErrStatus(err);
          if ((st === 429 || st >= 500) && attempt < delays.length) {
            await new Promise((r) => setTimeout(r, delays[attempt]));
            continue;
          }
          break;
        }
      }
      const finalStatus = getErrStatus(lastErr);
      if (finalStatus === 503 || finalStatus === 504 || finalStatus === 429) {
        const response = await callModel(FALLBACK_MODEL);
        return { response, usedModel: FALLBACK_MODEL };
      }
      throw lastErr;
    }

    try {
      const { response, usedModel } = await generateWithResilience();

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: "The AI agent returned an empty response. Please try rephrasing." });
        return;
      }

      assistantStats.totalRequests += 1;
      if (parsedImage) assistantStats.imageRequests += 1;
      res.json({ reply, model: usedModel });
    } catch (err: unknown) {
      const status =
        typeof (err as { status?: number })?.status === "number"
          ? (err as { status: number }).status
          : 500;
      const rawMsg = err instanceof Error ? err.message : "Request failed.";

      if (status === 429) {
        res.status(429).json({ error: "Too many requests right now. Please wait a moment and try again." });
        return;
      }
      if (status === 401 || status === 403) {
        res.status(403).json({ error: "Server API key was rejected. Check GEMINI_API_KEY configuration." });
        return;
      }
      if (status === 400) {
        res.status(400).json({ error: rawMsg || "Could not process that question or image." });
        return;
      }
      if (status === 503 || status === 504) {
        res.status(status).json({ error: "AI model is temporarily busy. Please try again in a few seconds." });
        return;
      }

      console.error("AI agent route error:", status, rawMsg);
      res.status(500).json({ error: "AI agent could not respond right now. Please try again." });
    }
  });

  const distDir = path.resolve(__dirname, "dist");
  const isProd = process.env.NODE_ENV === "production" && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: "spa",
    });
    // HMR is disabled in this environment; return a no-op Vite client shim so the browser
    // never opens a WebSocket transport to an unexposed HMR port.
    app.get("/@vite/client", (_req, res) => {
      res.type("application/javascript").send(
        [
          "export const createHotContext = () => ({ accept() {}, dispose() {}, prune() {}, invalidate() {}, on() {}, off() {}, send() {} });",
          "export const updateStyle = (id, content) => {",
          "  let el = document.querySelector(`style[data-vite-dev-id=${JSON.stringify(id)}]`);",
          "  if (!el) { el = document.createElement('style'); el.setAttribute('data-vite-dev-id', id); document.head.appendChild(el); }",
          "  el.textContent = content;",
          "};",
          "export const removeStyle = (id) => {",
          "  const el = document.querySelector(`style[data-vite-dev-id=${JSON.stringify(id)}]`);",
          "  if (el) el.remove();",
          "};",
          "export const injectQuery = (id) => id;",
        ].join("\n")
      );
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SnapCycle server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error("Failed to start SnapCycle server:", err);
  process.exit(1);
});
