import { useEffect } from "react";
import { GripVertical } from "lucide-react";
import { m } from "motion/react";
import { SafeImage } from "@/components/ui/Primitives";
import { Shelf3DStage } from "@/components/shelf3d";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { ShelfItem } from "@/types/unmask";
import { UNMASK_SPRINGS } from "./MotionProvider";

interface LiveRoutineShelfProps {
  items: ShelfItem[];
  onProductClick?: (productId: string) => void;
  playKey?: number;
  variant?: "full" | "compact" | "cabinet";
  filterProductIds?: string[];
}

export function LiveRoutineShelf({
  items,
  onProductClick,
  playKey = 0,
  variant = "full",
  filterProductIds,
}: LiveRoutineShelfProps) {
  const syncShelfWorldLayout = useUnmaskStore((s) => s.syncShelfWorldLayout);

  useEffect(() => {
    syncShelfWorldLayout();
  }, [items, syncShelfWorldLayout]);

  if (!items.length) {
    return null;
  }

  return (
    <div className="space-y-4">
      <Shelf3DStage
        items={items}
        playKey={playKey}
        variant={variant}
        filterProductIds={filterProductIds}
        onProductClick={onProductClick}
        showToolbar={variant === "full"}
      />

      {variant === "full" ? (
        <div className="lg:hidden">
          <p className="text-[11px] text-[#6B575A] dark:text-[#A8A1A2] mb-2">
            Quick rearrange (3D drag on larger screens)
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {items.map((item) => (
              <m.div
                key={item.id}
                layout
                transition={UNMASK_SPRINGS.gentle}
                className="group relative shrink-0 w-[88px]"
              >
                <MobileShelfThumb item={item} onProductClick={onProductClick} />
              </m.div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MobileShelfThumb({
  item,
  onProductClick,
}: {
  item: ShelfItem;
  onProductClick?: (productId: string) => void;
}) {
  return (
    <>
      <div className="absolute -left-1 top-1 opacity-40 text-[#6B575A]">
        <GripVertical className="h-3 w-3" />
      </div>
      <button
        type="button"
        onClick={() => onProductClick?.(item.productId)}
        className="w-full aspect-[3/4] rounded-xl overflow-hidden border border-[#EFE2E2] shadow-sm bg-[#FAF6F6] dark:bg-[#1B1316]"
      >
        <SafeImage src={item.image} alt={item.productName} className="w-full h-full object-cover" />
      </button>
      <p className="text-[10px] mt-1 truncate">{item.productName}</p>
    </>
  );
}