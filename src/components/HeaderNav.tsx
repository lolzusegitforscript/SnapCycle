import { Award, BookOpen, Camera, ClipboardList, Info } from 'lucide-react';
import { motion } from 'motion/react';
import { getRankIndex, MATERIAL_ORDER, MATERIALS, RANKS } from '../data/ecobotData';
import type { PageId } from '../types/ecobot';
import { JIGGLE_SPRING, JiggleButton } from './MotionPrimitives';

interface HeaderNavProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  points: number;
  scoreBumpKey: number;
}

const NAV_ITEMS: { id: PageId; label: string; icon: typeof Camera }[] = [
  { id: 'scan', label: 'Scan', icon: Camera },
  { id: 'guide', label: 'Guide', icon: BookOpen },
  { id: 'log', label: 'Log', icon: ClipboardList },
  { id: 'rewards', label: 'Rewards', icon: Award },
  { id: 'about', label: 'About', icon: Info },
];

export function HeaderNav({
  activePage,
  onNavigate,
  points,
  scoreBumpKey,
}: HeaderNavProps) {
  const rank = RANKS[getRankIndex(points)];

  return (
    <>
      <header className="liquid-bar sticky top-0 z-30 border-b border-white/18">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark with jiggling material swatches */}
          <JiggleButton
            type="button"
            onClick={() => onNavigate('scan')}
            className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap text-left"
          >
            <span className="flex items-center gap-0.5" aria-hidden="true">
              {MATERIAL_ORDER.map((key, idx) => (
                <motion.span
                  key={`${key}-${scoreBumpKey}`}
                  initial={
                    scoreBumpKey > 0
                      ? { scaleY: 0.65, y: 3 }
                      : false
                  }
                  animate={{ scaleY: 1, y: 0 }}
                  whileHover={{ scaleY: 1.28, y: -2 }}
                  transition={{
                    ...JIGGLE_SPRING,
                    delay: idx * 0.04,
                  }}
                  className="block h-5 w-2 origin-bottom rounded-[2px]"
                  style={{ backgroundColor: MATERIALS[key].color }}
                />
              ))}
            </span>
            <span className="font-display text-2xl font-extrabold tracking-tight text-white">
              SnapCycle
            </span>
          </JiggleButton>

          {/* Zone 2: Desktop Single-Line Text Navigation */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <JiggleButton
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-h-[40px] shrink-0 whitespace-nowrap px-1 py-2 text-sm font-bold transition-colors duration-150 ${
                    isActive
                      ? 'text-white'
                      : 'text-[#eef0ff]/70 hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-underline"
                      transition={JIGGLE_SPRING}
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--acc)]"
                    />
                  )}
                </JiggleButton>
              );
            })}
          </nav>

          {/* Zone 3: Unboxed Points & Rank Action with elastic bounce */}
          <div className="flex shrink-0 items-center">
            <motion.button
              key={scoreBumpKey}
              type="button"
              onClick={() => onNavigate('rewards')}
              initial={scoreBumpKey > 0 ? { scale: 1.24, rotate: -2 } : false}
              animate={{ scale: 1, rotate: 0 }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scaleX: 1.08, scaleY: 0.9 }}
              transition={JIGGLE_SPRING}
              aria-label={`${points.toLocaleString()} points, rank ${rank.name}. Open rewards.`}
              className="min-h-[40px] shrink-0 whitespace-nowrap text-right text-sm transition-colors hover:text-white"
            >
              <span className="font-display text-xl font-extrabold tabular-nums text-white">
                {points.toLocaleString()}
              </span>
              <span className="ml-1 text-[#eef0ff]/75">pts</span>
              <span className="mx-1.5 text-[#eef0ff]/40" aria-hidden="true">
                ·
              </span>
              <span className="font-bold text-[var(--acc)]">{rank.name}</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Thumb Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="liquid-bar fixed inset-x-0 bottom-0 z-40 border-t border-white/18 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid h-15 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <JiggleButton
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors duration-150 ${
                  isActive
                    ? 'text-[var(--acc)]'
                    : 'text-[#eef0ff]/65 hover:text-white'
                }`}
              >
                <motion.div
                  animate={isActive ? { scale: 1.15, y: -1 } : { scale: 1, y: 0 }}
                  transition={JIGGLE_SPRING}
                >
                  <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 1.8} />
                </motion.div>
                <span className="text-[11px] font-bold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </JiggleButton>
            );
          })}
        </div>
      </nav>
    </>
  );
}
