import { Download, Plus, Share2, Trash2, Undo2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { MATERIAL_ORDER, MATERIALS } from '../data/ecobotData';
import type { LogEntry, MaterialKey } from '../types/ecobot';
import {
  JIGGLE_SPRING,
  JiggleButton,
  LiquidGlassCard,
} from './MotionPrimitives';

interface LogViewProps {
  log: LogEntry[];
  onQuickLog: (materialKey: MaterialKey) => void;
  onUndo: () => void;
  onClear: () => void;
}

export function LogView({ log, onQuickLog, onUndo, onClear }: LogViewProps) {
  const [shareStatus, setShareStatus] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const stats = useMemo(() => {
    const counts: Record<string, number> = {
      paper: 0,
      plastic: 0,
      leaf: 0,
      metal: 0,
    };
    const perDay: Record<string, number> = {};

    for (const entry of log) {
      counts[entry.n] = (counts[entry.n] ?? 0) + 1;
      const dayKey = new Date(entry.t).toDateString();
      perDay[dayKey] = (perDay[dayKey] ?? 0) + 1;
    }

    const now = new Date();
    const todayKey = now.toDateString();
    const todayCount = perDay[todayKey] ?? 0;

    let streak = 0;
    const cursor = new Date(now);
    if (!perDay[cursor.toDateString()]) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (perDay[cursor.toDateString()]) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    const days = Array.from({ length: 7 }, (_, idx) => {
      const date = new Date(now);
      date.setDate(date.getDate() - (6 - idx));
      const count = perDay[date.toDateString()] ?? 0;
      return {
        key: date.toDateString(),
        shortLabel: date.toLocaleDateString([], { weekday: 'narrow' }),
        fullLabel: date.toLocaleDateString([], {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        }),
        count,
        isToday: idx === 6,
      };
    });

    const maxDayCount = Math.max(1, ...days.map((d) => d.count));

    return {
      counts,
      todayCount,
      streak,
      days,
      maxDayCount,
    };
  }, [log]);

  const handleShare = async () => {
    const summaryParts = Object.entries(stats.counts)
      .filter(([, count]) => count > 0)
      .map(([key, count]) => {
        const mat = MATERIALS[key as MaterialKey];
        return `${count} ${mat ? mat.name : key}`;
      });

    const text = `My SnapCycle log: ${
      log.length > 0 && summaryParts.length > 0
        ? summaryParts.join(', ')
        : 'nothing logged yet'
    }.`;

    try {
      if (navigator.share) {
        await navigator.share({ text });
        setShareStatus('Shared log summary.');
      } else {
        await navigator.clipboard.writeText(text);
        setShareStatus('Copied log summary to clipboard.');
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setShareStatus('Could not share from this browser view.');
      }
    }
  };

  const handleExportCsv = () => {
    if (log.length === 0) return;
    const rows = [
      'Material,Timestamp,Local Date',
      ...log.map((entry) => {
        const mat = MATERIALS[entry.n as MaterialKey];
        const name = mat ? mat.name : entry.n;
        const iso = new Date(entry.t).toISOString();
        const local = new Date(entry.t).toLocaleString();
        return `"${name}","${iso}","${local.replace(/"/g, '""')}"`;
      }),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `snapcycle-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setShareStatus('Downloaded CSV export.');
  };

  const recentEntries = useMemo(() => [...log].slice(-10).reverse(), [log]);

  return (
    <section aria-label="Sorting log" className="space-y-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="font-display text-balance text-5xl font-extrabold tracking-tight text-white">
            Sorting Log
          </h1>
          <p className="text-base font-bold tabular-nums text-[#eef0ff]/80">
            <span>
              {log.length} {log.length === 1 ? 'item' : 'items'} sorted
            </span>
            <span className="mx-2 text-[#eef0ff]/40" aria-hidden="true">
              ·
            </span>
            <span>{stats.todayCount} today</span>
            <span className="mx-2 text-[#eef0ff]/40" aria-hidden="true">
              ·
            </span>
            <span>
              {stats.streak} {stats.streak === 1 ? 'day' : 'days'} streak
            </span>
          </p>
        </div>

        {/* Quick manual log buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {MATERIAL_ORDER.map((key) => {
            const mat = MATERIALS[key];
            return (
              <JiggleButton
                key={key}
                type="button"
                onClick={() => onQuickLog(key)}
                className="liquid-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" style={{ color: mat.color }} />
                <span>{mat.name}</span>
              </JiggleButton>
            );
          })}
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Column: 7-day chart + Material Counts */}
        <div className="space-y-6 lg:col-span-6">
          {/* 7-day Activity Chart */}
          <LiquidGlassCard className="rounded-3xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#eef0ff]/85">
                Last 7 days
              </h2>
              <span className="text-xs tabular-nums text-[#eef0ff]/55">
                Peak: {stats.maxDayCount}{' '}
                {stats.maxDayCount === 1 ? 'item' : 'items'}
              </span>
            </div>

            <div
              role="img"
              aria-label="Items sorted per day over the past 7 days"
              className="grid h-40 grid-cols-7 items-end gap-2.5 pt-4"
            >
              {stats.days.map((day, idx) => {
                const barPx =
                  day.count === 0
                    ? 4
                    : Math.max(
                        10,
                        Math.round((day.count / stats.maxDayCount) * 92),
                      );
                return (
                  <div
                    key={day.key}
                    title={`${day.fullLabel}: ${day.count}`}
                    className="flex flex-col items-center justify-end gap-2"
                  >
                    <span className="text-xs font-bold tabular-nums text-[#eef0ff]/85">
                      {day.count}
                    </span>
                    <motion.div
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      whileHover={{ scaleY: 1.12, scaleX: 1.06 }}
                      transition={{ ...JIGGLE_SPRING, delay: idx * 0.03 }}
                      className="w-full origin-bottom rounded-md"
                      style={{
                        height: `${barPx}px`,
                        background:
                          day.count > 0
                            ? 'linear-gradient(180deg, #cfd8ff 0%, #8a7cff 100%)'
                            : 'rgba(255,255,255,0.14)',
                        boxShadow:
                          day.count > 0
                            ? '0 0 14px rgba(138, 124, 255, 0.45)'
                            : undefined,
                      }}
                    />
                    <span
                      className={`text-xs font-bold ${
                        day.isToday
                          ? 'text-white underline underline-offset-4'
                          : 'text-[#eef0ff]/60'
                      }`}
                    >
                      {day.shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </LiquidGlassCard>

          {/* Material Breakdown */}
          <LiquidGlassCard className="rounded-3xl p-6">
            <h2 className="mb-3 text-sm font-bold text-[#eef0ff]/85">
              Totals by material
            </h2>
            <div className="divide-y divide-white/12">
              {MATERIAL_ORDER.map((key) => {
                const mat = MATERIALS[key];
                const count = stats.counts[key] ?? 0;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="block h-5 w-2 rounded-[2px]"
                        style={{ backgroundColor: mat.color }}
                      />
                      <span className="font-display text-2xl font-extrabold text-white">
                        {mat.name}
                      </span>
                    </div>
                    <motion.span
                      key={count}
                      initial={{ scale: 1.2 }}
                      animate={{ scale: 1 }}
                      transition={JIGGLE_SPRING}
                      className="font-display text-3xl font-extrabold tabular-nums text-white"
                    >
                      {count}
                    </motion.span>
                  </div>
                );
              })}
            </div>
          </LiquidGlassCard>
        </div>

        {/* Right Column: Latest Activity & Log Actions */}
        <div className="space-y-6 lg:col-span-6">
          <LiquidGlassCard className="rounded-3xl p-6">
            <h2 className="mb-3 text-sm font-bold text-[#eef0ff]/85">
              Latest entries
            </h2>

            {recentEntries.length === 0 ? (
              <p className="py-4 text-sm text-[#eef0ff]/65">
                Nothing logged yet. Scan an item or use the quick add buttons above.
              </p>
            ) : (
              <ul className="divide-y divide-white/12">
                {recentEntries.map((entry, idx) => {
                  const mat = MATERIALS[entry.n as MaterialKey];
                  const formattedTime = new Date(entry.t).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  });
                  return (
                    <motion.li
                      key={`${entry.t}-${idx}`}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={JIGGLE_SPRING}
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="block h-3.5 w-1.5 rounded-[2px]"
                          style={{
                            backgroundColor: mat ? mat.color : '#e8ecff',
                          }}
                        />
                        <span className="font-bold text-white">
                          {mat ? mat.name : entry.n}
                        </span>
                      </div>
                      <span className="tabular-nums text-[#eef0ff]/65">
                        {formattedTime}
                      </span>
                    </motion.li>
                  );
                })}
              </ul>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-white/14 pt-5">
              <JiggleButton
                type="button"
                onClick={handleShare}
                className="liquid-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white"
              >
                <Share2 className="h-4 w-4" />
                <span>Share log</span>
              </JiggleButton>

              <JiggleButton
                type="button"
                onClick={handleExportCsv}
                disabled={log.length === 0}
                className="liquid-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Download className="h-4 w-4" />
                <span>Export CSV</span>
              </JiggleButton>

              <JiggleButton
                type="button"
                onClick={onUndo}
                disabled={log.length === 0}
                className="liquid-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Undo2 className="h-4 w-4" />
                <span>Undo last</span>
              </JiggleButton>

              {!confirmClear ? (
                <JiggleButton
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  disabled={log.length === 0}
                  className="liquid-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-[#eef0ff]/90 hover:border-red-400/50 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Clear log</span>
                </JiggleButton>
              ) : (
                <div className="flex items-center gap-2">
                  <JiggleButton
                    type="button"
                    onClick={() => {
                      onClear();
                      setConfirmClear(false);
                      setShareStatus('Log cleared. Points were kept.');
                    }}
                    className="inline-flex min-h-[44px] items-center rounded-full bg-red-500 px-4 py-2 text-sm font-bold text-white hover:bg-red-400"
                  >
                    Confirm clear
                  </JiggleButton>
                  <JiggleButton
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="liquid-btn inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-sm font-bold text-white"
                  >
                    Cancel
                  </JiggleButton>
                </div>
              )}
            </div>

            {shareStatus && (
              <p
                aria-live="polite"
                className="mt-3 text-sm text-[#eef0ff]/75"
              >
                {shareStatus}
              </p>
            )}
          </LiquidGlassCard>
        </div>
      </div>
    </section>
  );
}
