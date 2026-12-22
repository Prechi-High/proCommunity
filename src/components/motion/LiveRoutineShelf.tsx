import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { m } from "motion/react";
import { Flower2, GripVertical, Share2, Sparkles, Sticker } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { ShelfItem, ShelfWorldDecor } from "@/types/unmask";
import { UNMASK_SPRINGS } from "./MotionProvider";

interface LiveRoutineShelfProps {
  items: ShelfItem[];
  onProductClick?: (productId: string) => void;
  /** @deprecated No-op after shelf 3D deferral; kept for call-site stability */
  playKey?: number;
  variant?: "full" | "compact" | "cabinet";
  filterProductIds?: string[];
}

function ShelfTier({
  tierIndex,
  children,
  className = "",
}: {
  tierIndex: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <m.div
      className={`relative ${className}`}
      style={{
        perspective: 900,
        transformStyle: "preserve-3d",
      }}
    >
      <div
        className="absolute inset-x-2 -bottom-1 h-3 rounded-b-lg bg-[#4a2c32]/25 blur-md"
        aria-hidden
      />
      <m.div
        className="relative min-h-[92px] rounded-xl border border-[#E8D4D6]/90 bg-gradient-to-b from-[#FFF9F7] to-[#F3E4E6] dark:from-[#1a1214] dark:to-[#120c0e] dark:border-[#3a2b30] shadow-[0_12px_28px_rgba(105,7,25,0.12)] px-2 py-3"
        style={{
          transform: `rotateX(${6 + tierIndex * 2}deg) translateZ(${tierIndex * 4}px)`,
        }}
      >
        <m.div
          className="absolute inset-x-3 top-0 h-1 rounded-full bg-white/50 dark:bg-white/10"
          aria-hidden
        />
        {children}
      </m.div>
    </m.div>
  );
}

function DecorFlower({ decor }: { decor: ShelfWorldDecor }) {
  return (
    <m.div
      className="pointer-events-none absolute bottom-6 z-20 select-none"
      style={{ left: `${decor.xPercent}%`, transform: "translateX(-50%)" }}
      initial={{ scale: 0.9, opacity: 0.85 }}
      animate={{ scale: 1, rotate: [-2, 2, -2] }}
      transition={{ rotate: { repeat: Infinity, duration: 6, ease: "easeInOut" } }}
    >
      <span
        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100/90 text-lg shadow-md ring-2 ring-white/80 dark:bg-emerald-950/70 dark:ring-[#261c1f]"
        style={{ transform: "rotateX(18deg)" }}
      >
        {decor.glyph}
      </span>
    </m.div>
  );
}

function ShelfStrip({
  items,
  onProductClick,
  size = "compact",
}: {
  items: ShelfItem[];
  onProductClick?: (productId: string) => void;
  size?: "compact" | "cabinet";
}) {
  if (!items.length) return null;
  const thumb = size === "cabinet" ? "w-[72px]" : "w-[64px]";

  return (
    <div
      className={`rounded-[20px] border border-[#EFE2E2] dark:border-[#261C1F] bg-gradient-to-b from-[#FDF8F8] to-[#FFFFFF] dark:from-[#140e10] dark:to-[#120C0E] p-3 ${
        size === "compact" ? "max-h-[200px]" : ""
      }`}
    >
      <ShelfTier tierIndex={0} className="w-full">
        <m.div className="flex gap-2 overflow-x-auto pb-1 items-end min-h-[64px]">
          {items.map((item) => (
            <m.div
              key={item.id}
              layout
              transition={UNMASK_SPRINGS.gentle}
              className={`group relative shrink-0 ${thumb}`}
            >
              <button
                type="button"
                onClick={() => onProductClick?.(item.productId)}
                className="w-full aspect-[3/4] rounded-lg overflow-hidden border border-white/80 shadow-md bg-[#FAF6F6] dark:bg-[#1B1316] hover:-translate-y-0.5 transition-transform"
              >
                <SafeImage
                  src={item.image}
                  alt={item.productName}
                  className="w-full h-full object-cover"
                />
              </button>
              <p className="mt-1 text-[10px] font-medium text-[#3E2E31] dark:text-[#A8A1A2] truncate">
                {item.productName}
              </p>
            </m.div>
          ))}
        </m.div>
      </ShelfTier>
    </div>
  );
}

export function LiveRoutineShelf({
  items,
  onProductClick,
  variant = "full",
  filterProductIds,
}: LiveRoutineShelfProps) {
  const shelfWorld = useUnmaskStore((s) => s.shelfWorld);
  const syncShelfWorldLayout = useUnmaskStore((s) => s.syncShelfWorldLayout);
  const renameShelfZone = useUnmaskStore((s) => s.renameShelfZone);
  const moveShelfItemToZone = useUnmaskStore((s) => s.moveShelfItemToZone);
  const addShelfDecor = useUnmaskStore((s) => s.addShelfDecor);

  const [dragItemId, setDragItemId] = useState<string | null>(null);
  const [shareHint, setShareHint] = useState<string | null>(null);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);

  const displayItems = useMemo(() => {
    if (!filterProductIds?.length) return items;
    const set = new Set(filterProductIds);
    return items.filter((i) => set.has(i.productId));
  }, [items, filterProductIds]);

  useEffect(() => {
    syncShelfWorldLayout();
  }, [items, syncShelfWorldLayout]);

  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const onDropOnZone = useCallback(
    (zoneId: string, targetIndex: number) => {
      if (!dragItemId) return;
      moveShelfItemToZone(dragItemId, zoneId, targetIndex);
      setDragItemId(null);
    },
    [dragItemId, moveShelfItemToZone],
  );

  const handleShareShelf = useCallback(() => {
    const blurb = `My Unmask shelf — ${items.length} products I'm actually using.`;
    setShareHint(blurb);
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator.share({ title: "My Unmask Shelf", text: blurb }).catch(() => undefined);
    }
  }, [items.length]);

  const placeFlower = useCallback(() => {
    addShelfDecor({
      id: `decor-${Date.now()}`,
      kind: "flower",
      glyph: "🌸",
      shelfTier: 1,
      xPercent: 12 + Math.random() * 76,
    });
  }, [addShelfDecor]);

  const placeSticker = useCallback(() => {
    addShelfDecor({
      id: `decor-${Date.now()}`,
      kind: "sticker",
      glyph: "✨",
      shelfTier: 0,
      xPercent: 8 + Math.random() * 84,
    });
  }, [addShelfDecor]);

  if (!displayItems.length) {
    return null;
  }

  if (variant === "compact") {
    return (
      <ShelfStrip items={displayItems} onProductClick={onProductClick} size="compact" />
    );
  }

  if (variant === "cabinet") {
    return (
      <ShelfStrip items={displayItems} onProductClick={onProductClick} size="cabinet" />
    );
  }

  if (!shelfWorld.zones.length) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2] max-w-xl">
          Your products live on tiered shelves — drag to rearrange, label zones, and decorate. This
          view is built for pride (and future posts from your shelf).
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={placeFlower}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#690719]/25 bg-white dark:bg-[#1B1316] px-3 py-1.5 text-[11px] font-semibold text-[#690719] dark:text-[#F5F3F2]"
          >
            <Flower2 className="h-3.5 w-3.5" />
            Add flower
          </button>
          <button
            type="button"
            onClick={placeSticker}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#690719]/25 bg-white dark:bg-[#1B1316] px-3 py-1.5 text-[11px] font-semibold text-[#690719] dark:text-[#F5F3F2]"
          >
            <Sticker className="h-3.5 w-3.5" />
            Sticker
          </button>
          <button
            type="button"
            onClick={handleShareShelf}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#690719] px-3 py-1.5 text-[11px] font-semibold text-white"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share shelf
          </button>
        </div>
      </div>
      {shareHint ? (
        <p className="text-[11px] text-[#6B575A] dark:text-[#A8A1A2] rounded-lg bg-[#FAF2F2] dark:bg-[#1B1316] px-3 py-2">
          <Sparkles className="inline h-3 w-3 mr-1 text-[#690719]" />
          {shareHint} (post-from-shelf hook coming soon)
        </p>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {shelfWorld.zones.map((zone) => {
          const zoneItems = zone.itemIds
            .map((id) => itemById.get(id))
            .filter(Boolean) as ShelfItem[];
          const tiers: ShelfItem[][] = [[], [], []];
          zoneItems.forEach((item, idx) => {
            tiers[idx % 3].push(item);
          });

          return (
            <section
              key={zone.id}
              className="relative rounded-[24px] border border-[#EFE2E2] dark:border-[#261C1F] bg-gradient-to-b from-[#FDF8F8] to-[#FFFFFF] dark:from-[#140e10] dark:to-[#120C0E] p-4 space-y-3"
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onDropOnZone(zone.id, zone.itemIds.length)}
            >
              <div className="flex items-center gap-2">
                {editingZoneId === zone.id ? (
                  <input
                    autoFocus
                    defaultValue={zone.label}
                    onBlur={(e) => {
                      renameShelfZone(zone.id, e.target.value);
                      setEditingZoneId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                    }}
                    className="font-editorial text-lg font-bold bg-transparent border-b border-[#690719] outline-none text-[#22070B] dark:text-[#F5F3F2] flex-1"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingZoneId(zone.id)}
                    className="font-editorial text-lg font-bold text-[#22070B] dark:text-[#F5F3F2] text-left"
                  >
                    {zone.label}
                  </button>
                )}
                <span className="text-[11px] tabular-nums text-[#6B575A]">{zoneItems.length}</span>
              </div>

              <div
                className="relative hidden lg:block w-full space-y-2"
                aria-label={`${zone.label} shelf tiers`}
              >
                {tiers.map((tierItems, tierIdx) => (
                  <ShelfTier key={tierIdx} tierIndex={tierIdx} className="w-full">
                    <m.div className="flex flex-wrap gap-2 items-end min-h-[64px]">
                      {tierItems.map((item) => (
                        <m.div
                          key={item.id}
                          draggable
                          onDragStart={() => setDragItemId(item.id)}
                          onDragEnd={() => setDragItemId(null)}
                          onDrop={(e) => {
                            e.stopPropagation();
                            onDropOnZone(zone.id, zone.itemIds.indexOf(item.id));
                          }}
                          layout
                          transition={UNMASK_SPRINGS.gentle}
                          className="group relative w-[72px] cursor-grab active:cursor-grabbing"
                        >
                          <div className="absolute -left-1 top-1 opacity-0 group-hover:opacity-60 text-[#6B575A]">
                            <GripVertical className="h-3 w-3" />
                          </div>
                          <button
                            type="button"
                            onClick={() => onProductClick?.(item.productId)}
                            className="w-full aspect-[3/4] rounded-lg overflow-hidden border border-white/80 shadow-md bg-[#FAF6F6] dark:bg-[#1B1316] hover:-translate-y-1 transition-transform"
                          >
                            <SafeImage
                              src={item.image}
                              alt={item.productName}
                              className="w-full h-full object-cover"
                            />
                          </button>
                          <p className="mt-1 text-[10px] font-medium text-[#3E2E31] dark:text-[#A8A1A2] truncate">
                            {item.productName}
                          </p>
                        </m.div>
                      ))}
                    </m.div>
                  </ShelfTier>
                ))}
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1 lg:hidden">
                {zoneItems.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setDragItemId(item.id)}
                    className="shrink-0 w-[88px]"
                  >
                    <button
                      type="button"
                      onClick={() => onProductClick?.(item.productId)}
                      className="w-full aspect-[3/4] rounded-xl overflow-hidden border border-[#EFE2E2] shadow-sm"
                    >
                      <SafeImage
                        src={item.image}
                        alt={item.productName}
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <p className="text-[10px] mt-1 truncate">{item.productName}</p>
                  </div>
                ))}
              </div>

              {shelfWorld.decor.map((d) => (
                <DecorFlower key={d.id} decor={d} />
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}