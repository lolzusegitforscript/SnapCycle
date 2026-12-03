import { ChevronDown, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import {
  GUIDE_ITEMS,
  MATERIAL_ORDER,
  MATERIALS,
} from '../data/ecobotData';
import type { GuideCategory } from '../types/ecobot';
import {
  JIGGLE_SPRING,
  JiggleButton,
  LiquidGlassCard,
  SOFT_SPRING,
} from './MotionPrimitives';

const FILTER_OPTIONS: { id: 'all' | GuideCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'paper', label: 'Paper' },
  { id: 'plastic', label: 'Plastic' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'metal', label: 'Metal' },
  { id: 'special', label: 'Special' },
];

export function GuideView() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | GuideCategory>('all');
  const [openMaterials, setOpenMaterials] = useState<Record<string, boolean>>({
    paper: true,
    plastic: false,
    leaf: false,
    metal: false,
  });

  const filteredItems = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return GUIDE_ITEMS.filter((entry) => {
      const matchesFilter = filter === 'all' || entry.category === filter;
      const matchesQuery =
        !trimmed ||
        entry.item.toLowerCase().includes(trimmed) ||
        entry.verdict.toLowerCase().includes(trimmed) ||
        entry.note.toLowerCase().includes(trimmed);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query]);

  const toggleMaterial = (key: string) => {
    setOpenMaterials((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section aria-label="Sorting guide" className="space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-balance text-5xl font-extrabold tracking-tight text-white">
          Sorting Guide
        </h1>
        <p className="max-w-2xl text-base text-[#eef0ff]/75">
          Search everyday items to see where they go, or inspect what belongs in
          each material bin.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Searchable "Can I recycle...?" lookup */}
        <div className="space-y-4 lg:col-span-7">
          <LiquidGlassCard className="rounded-3xl p-6">
            <label
              htmlFor="guide-search"
              className="block text-base font-bold text-white"
            >
              Can I recycle…?
            </label>
            <div className="relative mt-3">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#eef0ff]/55"
              />
              <input
                id="guide-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Try pizza box, receipt, aerosol, bubble tea…"
                autoComplete="off"
                className="liquid-input min-h-[48px] w-full rounded-2xl py-2.5 pr-11 pl-11 text-base text-white placeholder:text-[#eef0ff]/50"
              />
              {query && (
                <JiggleButton
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#eef0ff]/75 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </JiggleButton>
              )}
            </div>

            {/* Category filter segmented buttons */}
            <div
              role="group"
              aria-label="Filter items by category"
              className="mt-4 flex flex-wrap gap-1.5"
            >
              {FILTER_OPTIONS.map((opt) => {
                const selected = filter === opt.id;
                return (
                  <JiggleButton
                    key={opt.id}
                    type="button"
                    onClick={() => setFilter(opt.id)}
                    aria-pressed={selected}
                    className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                      selected
                        ? 'liquid-btn-solid'
                        : 'liquid-btn text-[#eef0ff]/85'
                    }`}
                  >
                    {opt.label}
                  </JiggleButton>
                );
              })}
            </div>

            <div className="mt-5 border-t border-white/14">
              {filteredItems.length === 0 ? (
                <p className="py-6 text-sm text-[#eef0ff]/65">
                  No matching item found. Check your local city or council recycling
                  guidelines.
                </p>
              ) : (
                <ul className="divide-y divide-white/12">
                  {filteredItems.map((entry) => (
                    <motion.li
                      key={entry.item}
                      layout
                      transition={SOFT_SPRING}
                      className="py-3.5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-bold text-white">{entry.item}</span>
                        <span className="text-sm font-bold text-[var(--acc)]">
                          {entry.verdict}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-[#eef0ff]/75">
                        {entry.note}
                      </p>
                    </motion.li>
                  ))}
                </ul>
              )}
            </div>
          </LiquidGlassCard>
        </div>

        {/* Right Column: Core 4 Materials */}
        <div className="space-y-3 lg:col-span-5">
          <h2 className="text-sm font-bold text-[#eef0ff]/75">
            Core material rules
          </h2>

          {MATERIAL_ORDER.map((key) => {
            const mat = MATERIALS[key];
            const isOpen = Boolean(openMaterials[key]);
            return (
              <LiquidGlassCard
                key={key}
                className="overflow-hidden rounded-3xl"
              >
                <JiggleButton
                  type="button"
                  onClick={() => toggleMaterial(key)}
                  aria-expanded={isOpen}
                  className="flex min-h-[56px] w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="block h-6 w-2.5 shrink-0 rounded-[3px]"
                      style={{ backgroundColor: mat.color }}
                    />
                    <div>
                      <div className="font-display text-2xl font-extrabold leading-none text-white">
                        {mat.name}
                      </div>
                      <div className="mt-1 text-xs text-[#eef0ff]/65">
                        {mat.binLabel}
                      </div>
                    </div>
                  </div>
                  <motion.div
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={JIGGLE_SPRING}
                  >
                    <ChevronDown className="h-5 w-5 shrink-0 text-[#eef0ff]/65" />
                  </motion.div>
                </JiggleButton>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={SOFT_SPRING}
                      className="overflow-hidden"
                    >
                      <div className="space-y-4 border-t border-white/12 px-5 pt-4 pb-5 text-sm">
                        <div>
                          <h3 className="font-bold text-white">Goes in</h3>
                          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[#eef0ff]/80">
                            {mat.goesIn.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h3 className="font-bold text-white">Keep out</h3>
                          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[#eef0ff]/72">
                            {mat.keepOut.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </LiquidGlassCard>
            );
          })}
        </div>
      </div>
    </section>
  );
}
