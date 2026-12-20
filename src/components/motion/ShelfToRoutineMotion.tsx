import type { ReactNode } from "react";
import { AnimatePresence, m } from "motion/react";
import { ArrowDown, ArrowUp, Check, HelpCircle } from "lucide-react";
import { UNMASK_EASE, UNMASK_SPRINGS, triggerHaptic, useUnmaskReducedMotion } from "./MotionProvider";

export interface MagneticShelfItemProps {
  id: string;
  name: string;
  brand?: string | null;
  category?: string | null;
  imageUrl?: string | null;
  selected: boolean;
  /** True when the exact canonical product is already in this routine */
  duplicateBlocked?: boolean;
  onToggle: (id: string) => void;
}

/**
 * Tactile Shelf-to-Routine curation card with magnetic press feedback,
 * smooth check-in pill, and gentle non-punitive duplicate notice.
 */
export function MagneticShelfItem({
  id,
  name,
  brand,
  category,
  imageUrl,
  selected,
  duplicateBlocked = false,
  onToggle,
}: MagneticShelfItemProps) {
  const reducedMotion = useUnmaskReducedMotion();

  return (
    <m.button
      type="button"
      disabled={duplicateBlocked}
      whileHover={reducedMotion || duplicateBlocked ? undefined : { y: -2 }}
      whileTap={reducedMotion || duplicateBlocked ? undefined : { scale: 0.985 }}
      transition={UNMASK_SPRINGS.detent}
      onClick={() => {
        if (duplicateBlocked) return;
        triggerHaptic("detent", reducedMotion);
        onToggle(id);
      }}
      className={`group relative flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
        selected
          ? "border-[var(--unmask-core)] bg-[var(--unmask-core)]/[0.06] dark:bg-[var(--unmask-rose)]/15"
          : duplicateBlocked
            ? "cursor-not-allowed border-[var(--unmask-divider)] bg-[var(--unmask-surface)] opacity-60"
            : "border-[var(--unmask-divider)] bg-[var(--unmask-canvas)] hover:border-[var(--unmask-rose)]/45"
      }`}
    >
      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--unmask-surface)] ring-1 ring-[var(--unmask-divider)]">
        {imageUrl ? (
          <img src={imageUrl} alt={name} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <span className="font-editorial text-base text-[var(--unmask-muted)]">
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-[var(--unmask-text)]">{name}</p>
        <p className="truncate text-xs text-[var(--unmask-muted)]">
          {[brand, category].filter(Boolean).join(" · ") || "On your Shelf"}
        </p>
        {duplicateBlocked && (
          <p className="mt-0.5 text-[11px] font-medium text-[var(--unmask-muted)]">
            Already in this routine
          </p>
        )}
      </div>

      <m.span
        animate={{
          scale: selected ? 1 : 0.9,
          opacity: selected ? 1 : 0.45,
        }}
        transition={UNMASK_SPRINGS.bloom}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
          selected
            ? "border-[var(--unmask-core)] bg-[var(--unmask-core)] text-white"
            : "border-[var(--unmask-divider)] bg-transparent text-transparent"
        }`}
      >
        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
      </m.span>
    </m.button>
  );
}

export interface CategoryFallbackOption {
  id: string;
  label: string;
  explanation: string;
}

export interface CategoryFallbackCardProps {
  productName: string;
  options: CategoryFallbackOption[];
  selectedCategoryId?: string | null;
  onSelect: (categoryId: string) => void;
}

/**
 * Plain-language category fallback selector shown only when AI confidence is low.
 */
export function CategoryFallbackCard({
  productName,
  options,
  selectedCategoryId,
  onSelect,
}: CategoryFallbackCardProps) {
  const reducedMotion = useUnmaskReducedMotion();

  return (
    <m.div
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: UNMASK_EASE.editorial }}
      className="rounded-2xl border border-[var(--unmask-divider)] bg-[var(--unmask-surface-warm)] p-4"
    >
      <div className="mb-3 flex items-start gap-2">
        <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--unmask-rose)]" />
        <div>
          <p className="text-xs font-semibold text-[var(--unmask-text)]">
            Where does {productName} fit best?
          </p>
          <p className="text-[11px] text-[var(--unmask-muted)]">
            Pick the closest role—you can reorder steps anytime.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {options.map((opt) => {
          const isPicked = opt.id === selectedCategoryId;
          return (
            <m.button
              key={opt.id}
              type="button"
              whileTap={reducedMotion ? undefined : { scale: 0.99 }}
              transition={UNMASK_SPRINGS.detent}
              onClick={() => {
                triggerHaptic("detent", reducedMotion);
                onSelect(opt.id);
              }}
              className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                isPicked
                  ? "border-[var(--unmask-core)] bg-[var(--unmask-core)]/[0.07]"
                  : "border-[var(--unmask-divider)] bg-[var(--unmask-canvas)] hover:border-[var(--unmask-rose)]/40"
              }`}
            >
              <p className="text-xs font-semibold text-[var(--unmask-text)]">{opt.label}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-[var(--unmask-muted)]">
                {opt.explanation}
              </p>
            </m.button>
          );
        })}
      </div>
    </m.div>
  );
}

export interface ReorderableItem {
  id: string;
  label: string;
  subtitle?: string;
  badge?: ReactNode;
}

export interface ReorderableRoutineListProps {
  items: ReorderableItem[];
  onReorder: (nextItems: ReorderableItem[]) => void;
  className?: string;
}

/**
 * Spring-animated reorder list using domAnimation-compatible transforms
 * (zero domMax overhead, full keyboard & mobile accessibility).
 */
export function ReorderableRoutineList({
  items,
  onReorder,
  className = "",
}: ReorderableRoutineListProps) {
  const reducedMotion = useUnmaskReducedMotion();

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [picked] = copy.splice(index, 1);
    copy.splice(target, 0, picked);
    triggerHaptic("detent", reducedMotion);
    onReorder(copy);
  };

  return (
    <ul className={`flex flex-col gap-2 ${className}`}>
      <AnimatePresence initial={false}>
        {items.map((item, idx) => (
          <m.li
            key={item.id}
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={UNMASK_SPRINGS.gentle}
            className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--unmask-divider)] bg-[var(--unmask-canvas)] px-3.5 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--unmask-surface)] text-xs font-semibold text-[var(--unmask-muted)]">
                {idx + 1}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--unmask-text)]">{item.label}</p>
                {item.subtitle && (
                  <p className="truncate text-[11px] text-[var(--unmask-muted)]">{item.subtitle}</p>
                )}
              </div>
              {item.badge}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => move(idx, -1)}
                aria-label={`Move ${item.label} up`}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--unmask-muted)] transition hover:bg-[var(--unmask-surface)] hover:text-[var(--unmask-text)] disabled:opacity-30"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === items.length - 1}
                onClick={() => move(idx, 1)}
                aria-label={`Move ${item.label} down`}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--unmask-muted)] transition hover:bg-[var(--unmask-surface)] hover:text-[var(--unmask-text)] disabled:opacity-30"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </m.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
