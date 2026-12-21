import type { BeautyDomain, ShelfItem, ShelfWorldState, ShelfWorldZone } from "@/types/unmask";

const DOMAIN_LABELS: Record<string, string> = {
  skincare: "Skincare",
  makeup: "Cosmetics",
  hair: "Hair",
  fragrance: "Fragrance",
  body: "Body care",
  nails: "Nails",
  wellness: "Wellness",
};

export function defaultZoneLabel(domain: BeautyDomain | string): string {
  return DOMAIN_LABELS[String(domain).toLowerCase()] ?? String(domain);
}

export function buildShelfWorldFromItems(
  items: ShelfItem[],
  existing?: ShelfWorldState,
): ShelfWorldState {
  const decor = existing?.decor ?? [];
  const labelByZone = new Map<string, string>();
  for (const z of existing?.zones ?? []) {
    labelByZone.set(z.id, z.label);
  }

  const byDomain = new Map<string, string[]>();
  for (const item of items) {
    const zoneId = String(item.domain || "skincare");
    const list = byDomain.get(zoneId) ?? [];
    list.push(item.id);
    byDomain.set(zoneId, list);
  }

  const zones: ShelfWorldZone[] = [];
  for (const [zoneId, itemIds] of byDomain) {
    const prev = existing?.zones.find((z) => z.id === zoneId);
    const ordered = prev
      ? [
          ...prev.itemIds.filter((id) => itemIds.includes(id)),
          ...itemIds.filter((id) => !prev.itemIds.includes(id)),
        ]
      : itemIds;
    zones.push({
      id: zoneId,
      label: labelByZone.get(zoneId) ?? defaultZoneLabel(zoneId),
      itemIds: ordered,
    });
  }

  zones.sort((a, b) => a.label.localeCompare(b.label));

  const itemIds = new Set(items.map((i) => i.id));
  const layout = existing?.layout?.filter((p) => itemIds.has(p.itemId));

  return {
    ...existing,
    zones,
    decor,
    ...(layout !== undefined ? { layout } : {}),
  };
}