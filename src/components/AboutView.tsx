import { motion } from 'motion/react';
import { MATERIAL_ORDER, MATERIALS } from '../data/ecobotData';
import { JIGGLE_SPRING, LiquidGlassCard } from './MotionPrimitives';

export function AboutView() {
  return (
    <section aria-label="About SnapCycle" className="space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-balance text-5xl font-extrabold tracking-tight text-white">
          About SnapCycle
        </h1>
        <p className="max-w-2xl text-base text-[#eef0ff]/75">
          How the camera classifier works, what it looks for, and how to get the
          most reliable sorting guidance.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <LiquidGlassCard className="space-y-4 rounded-3xl p-6 text-base leading-relaxed text-[#eef0ff]/85 lg:col-span-7">
          <p>
            SnapCycle compares what your camera sees—or a photo you upload, drop,
            or paste—against training photos of paper, plastic, leaves, and
            metal, then displays how confident it is for each category.
          </p>
          <p>
            Visual sorting has limits. Glossy coatings, clear plastic bottles,
            heavy shadows, and crushed cans can look ambiguous to a camera.
            Whenever confidence stays below 70%, SnapCycle reports{' '}
            <strong className="text-white">Not sure</strong> instead of
            guessing.
          </p>
          <p>
            Each item you log awards 1 point, tracked locally in your browser.
            Collect points to progress from Stardust to Galaxy.
          </p>
          <p className="border-t border-white/14 pt-4 text-sm text-[#eef0ff]/72">
            Recycling rules vary from city to city. If your local municipal
            council’s guidelines disagree with a tip here, always follow your
            council’s list.
          </p>
        </LiquidGlassCard>

        <LiquidGlassCard className="rounded-3xl p-6 lg:col-span-5">
          <h2 className="text-sm font-bold text-white">Recognized classes</h2>
          <ul className="mt-4 divide-y divide-white/12">
            {MATERIAL_ORDER.map((key) => {
              const mat = MATERIALS[key];
              return (
                <motion.li
                  key={key}
                  whileHover={{ x: 4 }}
                  transition={JIGGLE_SPRING}
                  className="py-3"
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
                  <p className="mt-1 pl-5 text-sm text-[#eef0ff]/72">
                    {mat.binLabel}
                  </p>
                </motion.li>
              );
            })}
          </ul>
        </LiquidGlassCard>
      </div>
    </section>
  );
}
