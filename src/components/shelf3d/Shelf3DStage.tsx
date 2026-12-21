import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Flower2, Lightbulb, Settings2, Share2, Sparkles, Sticker } from "lucide-react";
import type { ShelfItem } from "@/types/unmask";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { DEFAULT_SHELF_FINISH, DEFAULT_SHELF_PRESET } from "./constants";
import type { ShelfFinishId, ShelfPresetId } from "./constants";
import { resolveShelfDeviceQuality } from "./deviceQuality";
import { Shelf3DScene } from "./Shelf3DScene";
import { ShelfTemplatePicker } from "./ShelfTemplatePicker";
import { useShelfCinematic } from "./useShelfCinematic";

export interface Shelf3DStageProps {
  items: ShelfItem[];
  playKey: number;
  variant?: "full" | "compact" | "cabinet";
  filterProductIds?: string[];
  onProductClick?: (productId: string) => void;
  showToolbar?: boolean;
  className?: string;
}

function StageFallback() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#1a1214] text-[12px] text-white/70">
      Loading shelf…
    </div>
  );
}

export function Shelf3DStage({
  items,
  playKey,
  variant = "full",
  filterProductIds,
  onProductClick,
  showToolbar = true,
  className = "",
}: Shelf3DStageProps) {
  const shelfWorld = useUnmaskStore((s) => s.shelfWorld);
  const syncShelfWorldLayout = useUnmaskStore((s) => s.syncShelfWorldLayout);
  const setShelfPreset = useUnmaskStore((s) => s.setShelfPreset);
  const setShelfFinish = useUnmaskStore((s) => s.setShelfFinish);
  const setShelfLightEnabled = useUnmaskStore((s) => s.setShelfLightEnabled);
  const setShelfLayout = useUnmaskStore((s) => s.setShelfLayout);
  const completeShelfSetup = useUnmaskStore((s) => s.completeShelfSetup);
  const addShelfDecor = useUnmaskStore((s) => s.addShelfDecor);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [shareHint, setShareHint] = useState<string | null>(null);

  const presetId = (shelfWorld.presetId ?? DEFAULT_SHELF_PRESET) as ShelfPresetId;
  const finishId = (shelfWorld.finishId ?? DEFAULT_SHELF_FINISH) as ShelfFinishId;
  const lightEnabled = shelfWorld.lightEnabled !== false;
  const needsFirstSetup = shelfWorld.setupComplete !== true && items.length > 0;

  useEffect(() => {
    syncShelfWorldLayout();
  }, [items, syncShelfWorldLayout]);

  const filteredItems = useMemo(() => {
    if (!filterProductIds?.length) return items;
    const set = new Set(filterProductIds);
    return items.filter((i) => set.has(i.productId));
  }, [items, filterProductIds]);

  const quality = useMemo(() => resolveShelfDeviceQuality(), []);
  const cinematicEnabled = variant !== "compact" || playKey > 0;
  const { progress, fadeOpacity } = useShelfCinematic(playKey, cinematicEnabled);

  const heightClass =
    variant === "compact" ? "h-[220px] sm:h-[260px]" : variant === "cabinet" ? "h-[280px]" : "h-[min(52vh,420px)]";

  const handleShare = () => {
    const blurb = `My Unmask shelf — ${items.length} products I'm actually using.`;
    setShareHint(blurb);
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator.share({ title: "My Unmask Shelf", text: blurb }).catch(() => undefined);
    }
  };

  if (!items.length && !filteredItems.length) return null;

  return (
    <div className={`space-y-3 ${className}`}>
      {showToolbar && variant === "full" ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2] max-w-xl">
            Premium 3D shelf — drag products between tier slots, decorate, and share.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                addShelfDecor({
                  id: `decor-${Date.now()}`,
                  kind: "flower",
                  glyph: "🌸",
                  shelfTier: 1,
                  xPercent: 12 + Math.random() * 76,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#690719]/25 bg-white dark:bg-[#1B1316] px-3 py-1.5 text-[11px] font-semibold text-[#690719] dark:text-[#F5F3F2]"
            >
              <Flower2 className="h-3.5 w-3.5" />
              Add flower
            </button>
            <button
              type="button"
              onClick={() =>
                addShelfDecor({
                  id: `decor-${Date.now()}`,
                  kind: "sticker",
                  glyph: "✨",
                  shelfTier: 0,
                  xPercent: 8 + Math.random() * 84,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#690719]/25 bg-white dark:bg-[#1B1316] px-3 py-1.5 text-[11px] font-semibold text-[#690719] dark:text-[#F5F3F2]"
            >
              <Sticker className="h-3.5 w-3.5" />
              Sticker
            </button>
            <button
              type="button"
              aria-pressed={lightEnabled}
              onClick={() => setShelfLightEnabled(!lightEnabled)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${lightEnabled ? "border-[#B88932] bg-[#23170C] text-[#F9D79B]" : "border-[#690719]/25 bg-white dark:bg-[#1B1316] text-[#690719] dark:text-[#F5F3F2]"}`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {lightEnabled ? "Light on" : "Light off"}
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#690719]/25 bg-white dark:bg-[#1B1316] px-3 py-1.5 text-[11px] font-semibold text-[#690719] dark:text-[#F5F3F2]"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Redesign
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#690719] px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share shelf
            </button>
          </div>
        </div>
      ) : null}

      {shareHint ? (
        <p className="text-[11px] text-[#6B575A] dark:text-[#A8A1A2] rounded-lg bg-[#FAF2F2] dark:bg-[#1B1316] px-3 py-2">
          <Sparkles className="inline h-3 w-3 mr-1 text-[#690719]" />
          {shareHint}
        </p>
      ) : null}

      {(needsFirstSetup || pickerOpen) && variant === "full" ? (
        <ShelfTemplatePicker
          presetId={presetId}
          finishId={finishId}
          onPresetChange={setShelfPreset}
          onFinishChange={setShelfFinish}
          onConfirm={() => {
            completeShelfSetup();
            setPickerOpen(false);
          }}
        />
      ) : null}

      <div
        className={`relative w-full overflow-hidden rounded-[22px] border border-[#261C1F] ${heightClass}`}
      >
        <div
          className="pointer-events-none absolute inset-0 z-10 bg-[#0a0607] transition-opacity duration-300"
          style={{ opacity: fadeOpacity }}
          aria-hidden
        />
        <Canvas
          shadows={quality.dynamicShadows}
          dpr={quality.dpr}
          frameloop="demand"
          gl={{
            antialias: quality.tier !== "low",
            powerPreference: "high-performance",
            preserveDrawingBuffer: false,
            powerPreference: "high-performance",
          }}
          className="touch-none"
        >
          <Suspense fallback={null}>
            <Shelf3DScene
              items={filteredItems}
              presetId={presetId}
              finishId={finishId}
              layout={shelfWorld.layout}
              decor={shelfWorld.decor}
              quality={quality}
              cinematicProgress={progress}
              interactive={variant !== "compact"}
              lightOn={lightEnabled}
              onLayoutChange={setShelfLayout}
              onProductClick={onProductClick}
            />
          </Suspense>
        </Canvas>
        {!shelfWorld.zones.length ? null : (
          <p className="sr-only">Shelf zones synced for {shelfWorld.zones.length} categories</p>
        )}
      </div>
    </div>
  );
}