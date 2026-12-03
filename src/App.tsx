import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AboutView } from './components/AboutView';
import { GuideView } from './components/GuideView';
import { HeaderNav } from './components/HeaderNav';
import { LogView } from './components/LogView';
import { JIGGLE_SPRING, SOFT_SPRING } from './components/MotionPrimitives';
import { RewardsView } from './components/RewardsView';
import { ScanView } from './components/ScanView';
import { MATERIALS } from './data/ecobotData';
import { useEcoStorage } from './hooks/useEcoStorage';
import type { MaterialKey, PageId } from './types/ecobot';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('scan');
  const [accentColor, setAccentColor] = useState<string>('#e8ecff');
  const [toastMsg, setToastMsg] = useState<string>('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const { log, points, scoreBumpKey, addLogEntry, undoLastEntry, clearLog } =
    useEcoStorage();

  useEffect(() => {
    document.documentElement.style.setProperty('--acc', accentColor);
  }, [accentColor]);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    setToastVisible(true);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleLogMaterial = useCallback(
    (materialKey: string) => {
      const result = addLogEntry(materialKey);
      const mat = MATERIALS[materialKey as MaterialKey];
      const label = mat ? mat.name : materialKey;
      showToast(
        result.rankUp
          ? `Rank up: ${result.newRankName}`
          : `+1 point (${label})`,
      );
    },
    [addLogEntry, showToast],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative z-10 min-h-screen text-[#eef0ff]">
        <HeaderNav
          activePage={activePage}
          onNavigate={setActivePage}
          points={points}
          scoreBumpKey={scoreBumpKey}
        />

        <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 md:pt-10 md:pb-16">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.99 }}
              transition={SOFT_SPRING}
            >
              {activePage === 'scan' && (
                <ScanView
                  isActive={activePage === 'scan'}
                  onLogItem={handleLogMaterial}
                  onAccentChange={setAccentColor}
                />
              )}
              {activePage === 'guide' && <GuideView />}
              {activePage === 'log' && (
                <LogView
                  log={log}
                  onQuickLog={(key) => handleLogMaterial(key)}
                  onUndo={undoLastEntry}
                  onClear={clearLog}
                />
              )}
              {activePage === 'rewards' && (
                <RewardsView points={points} log={log} />
              )}
              {activePage === 'about' && <AboutView />}
            </motion.div>
          </AnimatePresence>
        </main>

        <AnimatePresence>
          {toastVisible && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 18, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.9 }}
              transition={JIGGLE_SPRING}
              className="liquid-glass pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-bold text-white md:bottom-8"
            >
              {toastMsg}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
