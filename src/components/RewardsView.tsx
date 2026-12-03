import { motion } from 'motion/react';
import { useMemo } from 'react';
import {
  DAILY_GOAL,
  getRankIndex,
  RANKS,
  REWARD_LADDER,
} from '../data/ecobotData';
import type { LogEntry } from '../types/ecobot';
import { LiquidGlassCard, SOFT_SPRING } from './MotionPrimitives';

interface RewardsViewProps {
  points: number;
  log: LogEntry[];
}

export function RewardsView({ points, log }: RewardsViewProps) {
  const rankIndex = getRankIndex(points);
  const currentRank = RANKS[rankIndex];
  const nextRank = RANKS[rankIndex + 1] ?? null;

  const rankFraction = nextRank
    ? (points - currentRank.minPoints) /
      (nextRank.minPoints - currentRank.minPoints)
    : 1;

  const todayCount = useMemo(() => {
    const today = new Date().toDateString();
    return log.filter((item) => new Date(item.t).toDateString() === today)
      .length;
  }, [log]);

  const dailyFraction = Math.min(1, todayCount / DAILY_GOAL);

  return (
    <section aria-label="Rewards and ranks" className="space-y-8">
      <header className="space-y-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-balance text-5xl font-extrabold tracking-tight text-white">
            Rewards
          </h1>
          <span className="text-sm font-bold text-[#eef0ff]/70">
            Coming soon
          </span>
        </div>
        <p className="max-w-2xl text-base text-[#eef0ff]/75">
          Every item you log earns 1 point. Climb cosmic ranks while reward
          redemptions are being prepared.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Current Rank & Daily Goal */}
        <div className="space-y-6 lg:col-span-5">
          <LiquidGlassCard interactive className="rounded-3xl p-6">
            <motion.div
              key={points}
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              transition={SOFT_SPRING}
              className="font-display text-6xl font-extrabold leading-none tabular-nums text-[var(--acc)]"
            >
              {points.toLocaleString()}
            </motion.div>
            <p className="mt-2 text-base font-bold text-white">
              points · Rank: {currentRank.name}
            </p>

            <div className="mt-5 space-y-2">
              <div className="h-2.5 overflow-hidden rounded-full bg-white/14">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{
                    scaleX: Math.max(0, Math.min(1, rankFraction)),
                  }}
                  transition={SOFT_SPRING}
                  className="h-full w-full origin-left rounded-full bg-[var(--acc)]"
                />
              </div>
              <p className="text-sm tabular-nums text-[#eef0ff]/75">
                {nextRank
                  ? `${(nextRank.minPoints - points).toLocaleString()} more points to reach ${nextRank.name}.`
                  : 'Top rank reached.'}
              </p>
            </div>

            <div className="mt-6 border-t border-white/14 pt-5">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="text-white">Daily goal</span>
                <span className="tabular-nums text-[#eef0ff]/80">
                  {Math.min(todayCount, DAILY_GOAL)} / {DAILY_GOAL} items today
                </span>
              </div>
              <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white/14">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: dailyFraction }}
                  transition={SOFT_SPRING}
                  className="h-full w-full origin-left rounded-full bg-[#4fd2ff]"
                />
              </div>
            </div>
          </LiquidGlassCard>

          <LiquidGlassCard className="rounded-3xl p-6">
            <h2 className="text-sm font-bold text-white">Rank milestones</h2>
            <ul className="mt-3 divide-y divide-white/12">
              {RANKS.map((tier, idx) => {
                const unlocked = idx <= rankIndex;
                return (
                  <li
                    key={tier.name}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <span
                      className={
                        unlocked
                          ? 'font-bold text-white'
                          : 'text-[#eef0ff]/55'
                      }
                    >
                      {tier.name}
                    </span>
                    <span className="tabular-nums text-[#eef0ff]/75">
                      {tier.minPoints.toLocaleString()} pts
                    </span>
                  </li>
                );
              })}
            </ul>
          </LiquidGlassCard>
        </div>

        {/* Right Column: Reward Ladder */}
        <LiquidGlassCard className="rounded-3xl p-6 lg:col-span-7">
          <h2 className="text-lg font-bold text-white">
            What your points will unlock
          </h2>
          <p className="mt-1 text-sm text-[#eef0ff]/75">
            1 RM for every 1,000 points, up to RM 50. Or 50,000 points for 1,000
            Robux.
          </p>

          <ul className="mt-5 divide-y divide-white/12">
            {REWARD_LADDER.map((tier) => {
              const frac = Math.min(1, points / tier.pointsRequired);
              const remaining = Math.max(0, tier.pointsRequired - points);
              return (
                <li key={tier.name} className="py-4">
                  <div className="flex items-baseline justify-between gap-4 font-bold">
                    <span className="text-base text-white">{tier.name}</span>
                    <span className="text-sm tabular-nums text-[#eef0ff]/85">
                      {tier.pointsRequired.toLocaleString()} pts
                    </span>
                  </div>
                  <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white/14">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: frac }}
                      transition={SOFT_SPRING}
                      className="h-full w-full origin-left rounded-full bg-[var(--acc)]"
                    />
                  </div>
                  <p className="mt-1.5 text-xs tabular-nums text-[#eef0ff]/65">
                    {remaining === 0
                      ? 'Point target met · Locked until rewards open.'
                      : `${remaining.toLocaleString()} points to go · Locked until rewards open.`}
                  </p>
                </li>
              );
            })}
          </ul>

          <p className="mt-5 border-t border-white/14 pt-4 text-sm leading-relaxed text-[#eef0ff]/72">
            Rewards are not live yet, and points cannot be redeemed today. Your
            points and log are saved locally on this device only.
          </p>
        </LiquidGlassCard>
      </div>
    </section>
  );
}
