import {
  Camera,
  Check,
  Flashlight,
  ImagePlus,
  Pause,
  Play,
  RefreshCw,
  Volume2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  CONFIDENCE_THRESHOLD,
  getMaterialKey,
  MATERIALS,
} from '../data/ecobotData';
import { loadEcoModel, type TMImageModel } from '../lib/teachableMachine';
import type { MaterialKey, Prediction } from '../types/ecobot';
import {
  JIGGLE_SPRING,
  JiggleButton,
  LiquidGlassCard,
  SOFT_SPRING,
} from './MotionPrimitives';

interface ScanViewProps {
  isActive: boolean;
  onLogItem: (materialKey: string) => void;
  onAccentChange: (color: string) => void;
}

interface ZoomCapability {
  min: number;
  max: number;
  step?: number;
}

type ExtendedCapabilities = MediaTrackCapabilities & {
  torch?: boolean;
  zoom?: ZoomCapability;
};

type ExtendedSettings = MediaTrackSettings & {
  zoom?: number;
};

export function ScanView({
  isActive,
  onLogItem,
  onAccentChange,
}: ScanViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const modelRef = useRef<TMImageModel | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const smoothRef = useRef<Record<string, number>>({});
  const streakRef = useRef<{
    name: string | null;
    count: number;
    buzzed: string | null;
  }>({
    name: null,
    count: 0,
    buzzed: null,
  });

  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [paused, setPaused] = useState(false);
  const [overlayMsg, setOverlayMsg] = useState(
    'Start your camera to scan an item, or upload/drop a photo.',
  );
  const [errorState, setErrorState] = useState(false);

  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [zoomCap, setZoomCap] = useState<ZoomCapability | null>(null);
  const [zoomValue, setZoomValue] = useState(1);

  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [confidentClass, setConfidentClass] = useState<string | null>(null);
  const [topConfidence, setTopConfidence] = useState<number>(0);
  const [justLogged, setJustLogged] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setTorchSupported(false);
    setTorchOn(false);
    setZoomCap(null);
  }, []);

  const applyPredictions = useCallback(
    (list: Prediction[], skipSmoothing = false) => {
      const processed = list.map((pred) => {
        if (skipSmoothing) {
          smoothRef.current[pred.className] = pred.probability;
          return pred;
        }
        const prev = smoothRef.current[pred.className] ?? pred.probability;
        const next = 0.6 * prev + 0.4 * pred.probability;
        smoothRef.current[pred.className] = next;
        return { className: pred.className, probability: next };
      });

      let best: Prediction | null = null;
      for (const item of processed) {
        if (!best || item.probability > best.probability) {
          best = item;
        }
      }

      const sure =
        best && best.probability >= CONFIDENCE_THRESHOLD ? best.className : null;

      setPredictions(processed);
      setConfidentClass(sure);
      setTopConfidence(best ? Math.round(best.probability * 100) : 0);

      const matKey = sure ? getMaterialKey(sure) : null;
      onAccentChange(matKey ? MATERIALS[matKey].color : '#e8ecff');

      return sure;
    },
    [onAccentChange],
  );

  const startStream = useCallback(
    async (requestedFacing: 'environment' | 'user') => {
      stopStream();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Camera access is not available in this browser view. Try uploading or dropping a photo instead.',
        );
      }
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: requestedFacing },
        audio: false,
      });
      streamRef.current = mediaStream;

      const video = videoRef.current;
      if (video) {
        video.srcObject = mediaStream;
        await video.play();
      }

      const track = mediaStream.getVideoTracks()[0];
      const caps = (
        track?.getCapabilities ? track.getCapabilities() : {}
      ) as ExtendedCapabilities;
      setTorchSupported(Boolean(caps.torch));
      setTorchOn(false);

      if (caps.zoom) {
        setZoomCap(caps.zoom);
        const settings = (
          track.getSettings ? track.getSettings() : {}
        ) as ExtendedSettings;
        setZoomValue(settings.zoom ?? caps.zoom.min);
      } else {
        setZoomCap(null);
      }

      setCameraActive(true);
      setPaused(false);
    },
    [stopStream],
  );

  const handleStartCamera = useCallback(async () => {
    setIsLoading(true);
    setErrorState(false);
    setOverlayMsg('Starting camera and loading vision model…');

    if (photoUrl) {
      URL.revokeObjectURL(photoUrl);
      setPhotoUrl(null);
    }

    try {
      await startStream(facing);
      const model = await loadEcoModel();
      modelRef.current = model;
      setPredictions((prev) =>
        prev.length > 0
          ? prev
          : model
              .getClassLabels()
              .map((name) => ({ className: name, probability: 0 })),
      );
      setIsLoading(false);
    } catch (err) {
      stopStream();
      setIsLoading(false);
      setErrorState(true);
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setOverlayMsg(
          'Camera permission was blocked. Allow camera access in your browser settings, or upload a photo.',
        );
      } else if (err instanceof Error) {
        setOverlayMsg(err.message);
      } else {
        setOverlayMsg('Unable to start camera.');
      }
    }
  }, [facing, photoUrl, startStream, stopStream]);

  const handleFlipCamera = useCallback(async () => {
    const nextFacing = facing === 'environment' ? 'user' : 'environment';
    setFacing(nextFacing);
    try {
      await startStream(nextFacing);
    } catch {
      setFacing(facing);
      try {
        await startStream(facing);
      } catch {
        // Ignore fallback failure
      }
    }
  }, [facing, startStream]);

  const handleTogglePause = useCallback(() => {
    const video = videoRef.current;
    if (!cameraActive || !video) return;
    setPaused((prev) => {
      const next = !prev;
      if (next) {
        video.pause();
      } else {
        video.play().catch(() => {});
      }
      return next;
    });
  }, [cameraActive]);

  const handleToggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({
        advanced: [{ torch: !torchOn } as MediaTrackConstraintSet],
      });
      setTorchOn((prev) => !prev);
    } catch {
      // Torch constraint unsupported on this device
    }
  }, [torchOn]);

  const handleZoomChange = useCallback((nextZoom: number) => {
    setZoomValue(nextZoom);
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    track
      .applyConstraints({
        advanced: [{ zoom: nextZoom } as MediaTrackConstraintSet],
      })
      .catch(() => {});
  }, []);

  const classifyImageFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith('image/')) {
        setErrorState(true);
        setOverlayMsg('Please choose an image file (JPG, PNG, or WebP).');
        return;
      }

      setIsLoading(true);
      setErrorState(false);
      setOverlayMsg('Analyzing photo…');

      const nextUrl = URL.createObjectURL(file);
      try {
        const model = modelRef.current ?? (await loadEcoModel());
        modelRef.current = model;

        const img = new Image();
        img.src = nextUrl;
        await img.decode();

        const preds = await model.predict(img);

        setPhotoUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });

        if (cameraActive && videoRef.current) {
          setPaused(true);
          videoRef.current.pause();
        }
        applyPredictions(preds, true);
        setIsLoading(false);
      } catch (err) {
        URL.revokeObjectURL(nextUrl);
        setIsLoading(false);
        setErrorState(true);
        setOverlayMsg(
          err instanceof Error ? err.message : 'Could not analyze that photo.',
        );
      }
    },
    [applyPredictions, cameraActive],
  );

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void classifyImageFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void classifyImageFile(file);
    }
  };

  const handleClearPhoto = useCallback(() => {
    setPhotoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (cameraActive && videoRef.current) {
      setPaused(false);
      videoRef.current.play().catch(() => {});
    } else {
      setConfidentClass(null);
      setTopConfidence(0);
      onAccentChange('#e8ecff');
      setPredictions((prev) => prev.map((p) => ({ ...p, probability: 0 })));
    }
  }, [cameraActive, onAccentChange]);

  const handleLogCurrent = useCallback(() => {
    if (!confidentClass) return;
    const key = getMaterialKey(confidentClass) ?? confidentClass;
    onLogItem(key);
    setJustLogged(true);
    window.setTimeout(() => setJustLogged(false), 1100);
  }, [confidentClass, onLogItem]);

  const handleReadAloud = useCallback(() => {
    if (!confidentClass || !('speechSynthesis' in window)) return;
    const matKey = getMaterialKey(confidentClass);
    const mat = matKey ? MATERIALS[matKey] : null;
    const text = mat
      ? `${mat.name}. ${mat.binLabel}. ${mat.tips.join(' ')}`
      : confidentClass;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }, [confidentClass]);

  // Live camera inference loop
  useEffect(() => {
    if (!isActive || !cameraActive || paused || photoUrl) return;
    let rafId = 0;
    let lastTime = 0;
    let cancelled = false;

    const tick = async (now: number) => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(tick);

      const model = modelRef.current;
      const video = videoRef.current;
      if (!model || !video || video.readyState < 2 || now - lastTime < 160) {
        return;
      }
      lastTime = now;

      try {
        const preds = await model.predict(video);
        if (cancelled) return;
        const sure = applyPredictions(preds, false);

        if (sure && sure === streakRef.current.name) {
          streakRef.current.count += 1;
        } else {
          streakRef.current.name = sure;
          streakRef.current.count = 0;
        }
        if (!sure) {
          streakRef.current.buzzed = null;
        }
        if (
          sure &&
          streakRef.current.count >= 4 &&
          sure !== streakRef.current.buzzed
        ) {
          streakRef.current.buzzed = sure;
          if (navigator.vibrate) navigator.vibrate(45);
        }
      } catch {
        // Ignore transient frame prediction error
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [applyPredictions, cameraActive, isActive, paused, photoUrl]);

  // Support pasting an image from clipboard while on Scan tab
  useEffect(() => {
    if (!isActive) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            void classifyImageFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [classifyImageFile, isActive]);

  // Keyboard shortcuts on desktop when Scan tab is active
  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space' && cameraActive && !photoUrl) {
        e.preventDefault();
        handleTogglePause();
      } else if (e.key.toLowerCase() === 'l' && confidentClass) {
        e.preventDefault();
        handleLogCurrent();
      } else if (e.key.toLowerCase() === 'r' && confidentClass) {
        e.preventDefault();
        handleReadAloud();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    cameraActive,
    confidentClass,
    handleLogCurrent,
    handleReadAloud,
    handleTogglePause,
    isActive,
    photoUrl,
  ]);

  // Cleanup camera stream and speech on unmount
  useEffect(() => {
    return () => {
      stopStream();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [stopStream]);

  // Reset accent when navigating away from scan
  useEffect(() => {
    if (!isActive) {
      onAccentChange('#e8ecff');
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } else if (confidentClass) {
      const key = getMaterialKey(confidentClass);
      onAccentChange(key ? MATERIALS[key].color : '#e8ecff');
    }
  }, [confidentClass, isActive, onAccentChange]);

  const activeMaterialKey: MaterialKey | null = confidentClass
    ? getMaterialKey(confidentClass)
    : null;
  const activeMaterial = activeMaterialKey ? MATERIALS[activeMaterialKey] : null;
  const hasAnyPredictions = predictions.some((p) => p.probability > 0);
  const showOverlay = !cameraActive && !photoUrl;

  return (
    <section
      aria-label="Scanner"
      className="grid gap-8 lg:grid-cols-12 lg:items-start"
    >
      {/* Left Column: Camera / Photo Frame */}
      <div className="lg:col-span-6">
        <motion.div
          animate={{
            scale: isDragOver ? 1.02 : confidentClass ? 1.005 : 1,
          }}
          transition={JIGGLE_SPRING}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={`relative aspect-square w-full overflow-hidden rounded-[30px] bg-black ${
            isDragOver ? 'ring-2 ring-white' : ''
          }`}
          style={{
            boxShadow: `0 0 0 2px var(--acc), 0 0 42px color-mix(in srgb, var(--acc) 38%, transparent)`,
          }}
        >
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className={`h-full w-full object-cover ${
              facing === 'user' ? '-scale-x-100' : ''
            } ${cameraActive && !photoUrl ? 'block' : 'hidden'}`}
          />

          {photoUrl && (
            <motion.img
              key={photoUrl}
              initial={{ scale: 0.94, opacity: 0.6 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SOFT_SPRING}
              src={photoUrl}
              alt="Uploaded item for sorting"
              className="h-full w-full object-cover"
            />
          )}

          {showOverlay && (
            <div className="liquid-glass absolute inset-0 flex flex-col items-center justify-center gap-5 rounded-[30px] border-0 bg-[#080a18]/55 p-6 text-center">
              <motion.div
                whileHover={{ rotate: [0, -8, 8, 0], scale: 1.08 }}
                transition={JIGGLE_SPRING}
                className="liquid-btn flex h-14 w-14 items-center justify-center rounded-2xl text-white"
              >
                <Camera className="h-7 w-7" />
              </motion.div>
              <div className="max-w-xs space-y-1.5">
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
                  {errorState ? 'Camera unavailable' : 'Ready to sort'}
                </h2>
                <p className="text-sm leading-relaxed text-[#eef0ff]/80">
                  {overlayMsg}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <JiggleButton
                  type="button"
                  onClick={handleStartCamera}
                  disabled={isLoading}
                  className="liquid-btn-solid inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold disabled:opacity-50"
                >
                  <Camera className="h-4 w-4" />
                  <span>{errorState ? 'Try camera again' : 'Start camera'}</span>
                </JiggleButton>
                <JiggleButton
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoading}
                  className="liquid-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>Upload photo</span>
                </JiggleButton>
              </div>
              <p className="text-xs text-[#eef0ff]/60">
                Tip: Drag and drop or paste an image directly onto this frame.
              </p>
            </div>
          )}

          {/* Scrimmed in-frame liquid glass camera controls */}
          {(cameraActive || photoUrl) && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/35 to-transparent p-4">
              <div className="pointer-events-auto flex items-center gap-2">
                {torchSupported && !photoUrl && (
                  <JiggleButton
                    type="button"
                    onClick={handleToggleTorch}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold ${
                      torchOn
                        ? 'liquid-btn-solid'
                        : 'liquid-btn text-white'
                    }`}
                  >
                    <Flashlight className="h-4 w-4" />
                    <span>{torchOn ? 'Light on' : 'Light'}</span>
                  </JiggleButton>
                )}
                {photoUrl && (
                  <JiggleButton
                    type="button"
                    onClick={handleClearPhoto}
                    className="liquid-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white"
                  >
                    <X className="h-4 w-4" />
                    <span>{cameraActive ? 'Back to camera' : 'Clear photo'}</span>
                  </JiggleButton>
                )}
              </div>

              <div className="pointer-events-auto flex items-center gap-2">
                {cameraActive && !photoUrl && (
                  <JiggleButton
                    type="button"
                    onClick={handleFlipCamera}
                    className="liquid-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Flip</span>
                  </JiggleButton>
                )}
              </div>
            </div>
          )}
        </motion.div>

        {/* Hardware Zoom Slider when supported */}
        {zoomCap && cameraActive && !photoUrl && (
          <LiquidGlassCard className="mt-4 flex items-center gap-3 rounded-2xl px-4 py-3">
            <label
              htmlFor="camera-zoom"
              className="text-xs font-bold text-[#eef0ff]/80"
            >
              Zoom
            </label>
            <input
              id="camera-zoom"
              type="range"
              min={zoomCap.min}
              max={zoomCap.max}
              step={zoomCap.step ?? 0.1}
              value={zoomValue}
              onChange={(e) => handleZoomChange(Number(e.target.value))}
              className="w-full accent-[var(--acc)]"
            />
            <span className="w-10 text-right text-xs font-bold tabular-nums text-[#eef0ff]/80">
              {zoomValue.toFixed(1)}×
            </span>
          </LiquidGlassCard>
        )}
      </div>

      {/* Right Column: Classification Readout, Tips & Actions */}
      <div className="flex flex-col gap-5 lg:col-span-6">
        <LiquidGlassCard className="rounded-3xl p-6">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-xs font-bold tracking-wide text-[#eef0ff]/65">
              {photoUrl
                ? 'Photo result'
                : cameraActive
                  ? paused
                    ? 'Paused frame'
                    : 'Live detection'
                  : 'Waiting for input'}
            </span>
            {hasAnyPredictions && (
              <span className="text-sm font-bold tabular-nums text-[#eef0ff]/85">
                {topConfidence}% match
              </span>
            )}
          </div>

          {(confidentClass || hasAnyPredictions) && (
            <motion.h1
              key={confidentClass ?? 'unsure'}
              initial={{ scale: 0.9, y: 6 }}
              animate={{ scale: 1, y: 0 }}
              transition={JIGGLE_SPRING}
              aria-live="polite"
              className="font-display mt-2 text-balance text-6xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl"
              style={{
                color: activeMaterial ? activeMaterial.color : '#eef0ff',
                textShadow: activeMaterial
                  ? `0 0 28px color-mix(in srgb, ${activeMaterial.color} 42%, transparent)`
                  : undefined,
              }}
            >
              {confidentClass
                ? activeMaterial
                  ? activeMaterial.name
                  : confidentClass
                : 'Not sure'}
            </motion.h1>
          )}

          <p className="mt-2 text-base font-bold text-[#eef0ff]/80">
            {confidentClass && activeMaterial
              ? activeMaterial.binLabel
              : hasAnyPredictions
                ? 'Move closer, center a single item, or improve lighting.'
                : 'Point your camera at paper, plastic, leaves, or metal.'}
          </p>

          {/* Actionable Tips */}
          <div className="mt-5 border-t border-white/14 pt-4">
            {confidentClass ? (
              <ul className="space-y-2.5 text-base leading-relaxed text-[#eef0ff]/90">
                {(activeMaterial?.tips ?? [
                  'Check your local council recycling list for this item.',
                ]).map((tip) => (
                  <li key={tip} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: activeMaterial?.color ?? '#e8ecff',
                      }}
                    />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm leading-relaxed text-[#eef0ff]/65">
                SnapCycle waits for at least 70% confidence before suggesting a bin.
              </p>
            )}
          </div>

          {/* Primary Action Bar */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <JiggleButton
              type="button"
              onClick={handleLogCurrent}
              disabled={!confidentClass}
              className="liquid-btn-solid inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-35"
            >
              {justLogged ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>+1 point</span>
                </>
              ) : (
                <span>Log it</span>
              )}
            </JiggleButton>

            <JiggleButton
              type="button"
              onClick={handleTogglePause}
              disabled={!cameraActive || Boolean(photoUrl)}
              className="liquid-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              {paused ? (
                <>
                  <Play className="h-4 w-4" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" />
                  <span>Pause</span>
                </>
              )}
            </JiggleButton>

            <JiggleButton
              type="button"
              onClick={handleReadAloud}
              disabled={!confidentClass}
              className="liquid-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Volume2 className="h-4 w-4" />
              <span>Read aloud</span>
            </JiggleButton>

            <JiggleButton
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="liquid-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-white"
            >
              <ImagePlus className="h-4 w-4" />
              <span>Photo</span>
            </JiggleButton>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileInputChange}
              className="hidden"
            />
          </div>
        </LiquidGlassCard>

        {/* Confidence Breakdown Bars */}
        <LiquidGlassCard className="rounded-3xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#eef0ff]/85">
              Model confidence
            </h2>
            <span className="text-xs text-[#eef0ff]/55">70% threshold</span>
          </div>

          {predictions.length === 0 ? (
            <p className="text-sm text-[#eef0ff]/65">
              Start the camera or choose a photo to see live class probabilities.
            </p>
          ) : (
            <div className="space-y-3">
              {predictions.map((pred) => {
                const matKey = getMaterialKey(pred.className);
                const mat = matKey ? MATERIALS[matKey] : null;
                const pct = Math.round(pred.probability * 100);
                const barColor = mat ? mat.color : '#e8ecff';
                return (
                  <div
                    key={pred.className}
                    className="grid grid-cols-[5.5rem_1fr_3.2rem] items-center gap-3"
                  >
                    <span className="truncate text-sm font-bold text-[#eef0ff]/90">
                      {mat ? mat.name : pred.className}
                    </span>
                    <div className="relative h-2.5 overflow-hidden rounded-full bg-white/14">
                      <motion.div
                        animate={{ scaleX: Math.max(0, Math.min(1, pred.probability)) }}
                        transition={SOFT_SPRING}
                        className="h-full w-full origin-left rounded-full"
                        style={{
                          backgroundColor: barColor,
                          boxShadow: `0 0 12px color-mix(in srgb, ${barColor} 60%, transparent)`,
                        }}
                      />
                    </div>
                    <span className="text-right text-sm font-bold tabular-nums text-[#eef0ff]/85">
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </LiquidGlassCard>
      </div>
    </section>
  );
}
