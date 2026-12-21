import type { ShelfPresetId } from "./constants";
import { SHELF_PRESET_TIER_COUNTS, SLOTS_PER_TIER } from "./constants";

export interface ShelfSlot {
  id: string;
  tier: number;
  slotIndex: number;
  position: [number, number, number];
}

export function buildSlotsForPreset(presetId: ShelfPresetId): ShelfSlot[] {
  const tierCount = SHELF_PRESET_TIER_COUNTS[presetId];
  const slots: ShelfSlot[] = [];
  const tierYs =
    presetId === "noir-solo"
      ? [0.86]
      : presetId === "wall-niche"
        ? [0.55, 1.35]
        : presetId === "stand-organic"
          ? [0.35, 1.05, 1.75]
          : [0.4, 1.1, 1.8];

  for (let tier = 0; tier < tierCount; tier++) {
    const y = tierYs[tier] ?? 0.4 + tier * 0.7;
    const spread = presetId === "noir-solo" ? 0.46 : presetId === "boutique-vitrine" ? 0.42 : 0.38;
    const startX = -((SLOTS_PER_TIER - 1) * spread) / 2;
    for (let slotIndex = 0; slotIndex < SLOTS_PER_TIER; slotIndex++) {
      slots.push({
        id: `t${tier}-s${slotIndex}`,
        tier,
        slotIndex,
        position: [startX + slotIndex * spread, y, presetId === "noir-solo" ? 0.29 : 0.22],
      });
    }
  }
  return slots;
}

export function nearestSlot(
  slots: ShelfSlot[],
  world: [number, number, number],
  tierHint?: number,
): ShelfSlot | null {
  if (!slots.length) return null;
  let best: ShelfSlot | null = null;
  let bestDist = Infinity;
  for (const slot of slots) {
    if (tierHint !== undefined && slot.tier !== tierHint) continue;
    const dx = slot.position[0] - world[0];
    const dy = slot.position[1] - world[1];
    const dz = slot.position[2] - world[2];
    const d = dx * dx + dy * dy + dz * dz;
    if (d < bestDist) {
      bestDist = d;
      best = slot;
    }
  }
  if (best) return best;
  for (const slot of slots) {
    const dx = slot.position[0] - world[0];
    const dy = slot.position[1] - world[1];
    const dz = slot.position[2] - world[2];
    const d = dx * dx + dy * dy + dz * dz;
    if (d < bestDist) {
      bestDist = d;
      best = slot;
    }
  }
  return best;
}