/**
 * Pure planning helpers for user-submission dedupe / variant merge (routine history preserved server-side).
 */

export type ShelfRow = { id: string; userId: string; variantId: string; status: string };

export type MergePlan =
  | { action: "repoint"; shelfItemIds: string[] }
  | { action: "merge-into-existing"; fromShelfId: string; toShelfId: string }
  | { action: "noop" };

/** Plan how active shelf rows should move when `fromVariant` merges into `toVariant`. */
export function planShelfVariantMerge(
  shelves: ShelfRow[],
  fromVariantId: string,
  toVariantId: string,
): MergePlan[] {
  const active = shelves.filter((s) => s.status === "active" && s.variantId === fromVariantId);
  const plans: MergePlan[] = [];

  for (const row of active) {
    const existing = shelves.find(
      (s) =>
        s.status === "active" &&
        s.userId === row.userId &&
        s.variantId === toVariantId &&
        s.id !== row.id,
    );
    if (existing) {
      plans.push({ action: "merge-into-existing", fromShelfId: row.id, toShelfId: existing.id });
    } else {
      plans.push({ action: "repoint", shelfItemIds: [row.id] });
    }
  }

  if (!plans.length) plans.push({ action: "noop" });
  return plans;
}