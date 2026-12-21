import type { ShelfItem, ShelfSlotPlacement } from "@/types/unmask";
import { SLOTS_PER_TIER } from "./constants";
import type { ShelfSlot } from "./slots";

export function autoPlacements(
  itemIds: string[],
  slots: ShelfSlot[],
): ShelfSlotPlacement[] {
  const placements: ShelfSlotPlacement[] = [];
  const sortedSlots = [...slots].sort((a, b) => a.tier - b.tier || a.slotIndex - b.slotIndex);
  itemIds.forEach((itemId, idx) => {
    const slot = sortedSlots[idx % sortedSlots.length];
    if (!slot) return;
    placements.push({
      itemId,
      tier: slot.tier,
      slotIndex: slot.slotIndex,
    });
  });
  return placements;
}

export function mergePlacements(
  items: ShelfItem[],
  existing: ShelfSlotPlacement[] | undefined,
  slots: ShelfSlot[],
): ShelfSlotPlacement[] {
  const itemIds = items.map((i) => i.id);
  const byItem = new Map((existing ?? []).map((p) => [p.itemId, p]));
  const used = new Set<string>();
  const result: ShelfSlotPlacement[] = [];

  for (const id of itemIds) {
    const prev = byItem.get(id);
    if (prev) {
      const slotKey = `t${prev.tier}-s${prev.slotIndex}`;
      if (
        !used.has(slotKey) &&
        prev.tier >= 0 &&
        prev.slotIndex >= 0 &&
        prev.slotIndex < SLOTS_PER_TIER
      ) {
        used.add(slotKey);
        result.push(prev);
        continue;
      }
    }
  }

  const missing = itemIds.filter((id) => !result.some((r) => r.itemId === id));
  const freeSlots = slots.filter((s) => !used.has(s.id));
  for (let i = 0; i < missing.length; i++) {
    const slot = freeSlots[i] ?? slots[i % slots.length];
    if (!slot) break;
    result.push({
      itemId: missing[i],
      tier: slot.tier,
      slotIndex: slot.slotIndex,
    });
  }
  return result;
}

export function placementPosition(
  placements: ShelfSlotPlacement[],
  itemId: string,
  slots: ShelfSlot[],
): [number, number, number] | null {
  const p = placements.find((x) => x.itemId === itemId);
  if (!p) return null;
  const slot = slots.find((s) => s.tier === p.tier && s.slotIndex === p.slotIndex);
  return slot ? slot.position : null;
}