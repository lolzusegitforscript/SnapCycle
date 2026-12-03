import { useCallback, useEffect, useState } from 'react';
import { getRankIndex, RANKS } from '../data/ecobotData';
import type { LogEntry } from '../types/ecobot';

const LOG_KEY = 'ecobot-log';
const POINTS_KEY = 'ecobot-points';

function readInitialLog(): LogEntry[] {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LogEntry =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.n === 'string' &&
        typeof item.t === 'number',
    );
  } catch {
    return [];
  }
}

function readInitialPoints(fallback: number): number {
  try {
    const raw = localStorage.getItem(POINTS_KEY);
    if (raw === null) return fallback;
    const parsed = parseInt(raw, 10);
    return Number.isNaN(parsed) || parsed < 0 ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function useEcoStorage() {
  const [log, setLog] = useState<LogEntry[]>(() => readInitialLog());
  const [points, setPoints] = useState<number>(() => readInitialPoints(readInitialLog().length));
  const [scoreBumpKey, setScoreBumpKey] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(-200)));
    } catch {
      // Ignore storage quota errors
    }
  }, [log]);

  useEffect(() => {
    try {
      localStorage.setItem(POINTS_KEY, String(points));
    } catch {
      // Ignore storage quota errors
    }
  }, [points]);

  const addLogEntry = useCallback(
    (materialKey: string): { rankUp: boolean; newRankName: string } => {
      const beforeRank = getRankIndex(points);
      const nextPoints = points + 1;
      const afterRank = getRankIndex(nextPoints);

      setLog((prev) => [...prev, { n: materialKey, t: Date.now() }]);
      setPoints(nextPoints);
      setScoreBumpKey((k) => k + 1);

      if (navigator.vibrate) {
        navigator.vibrate(afterRank > beforeRank ? [60, 40, 60, 40, 120] : 40);
      }

      return {
        rankUp: afterRank > beforeRank,
        newRankName: RANKS[afterRank].name,
      };
    },
    [points],
  );

  const undoLastEntry = useCallback(() => {
    setLog((prev) => {
      if (prev.length === 0) return prev;
      return prev.slice(0, -1);
    });
    setPoints((prev) => Math.max(0, prev - 1));
  }, []);

  const clearLog = useCallback(() => {
    setLog([]);
  }, []);

  return {
    log,
    points,
    scoreBumpKey,
    addLogEntry,
    undoLastEntry,
    clearLog,
  };
}
