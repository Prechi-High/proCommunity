import test from "node:test";
import assert from "node:assert/strict";
import {
  computeEstimatedFinishAt,
  decreasePercentPerUse,
  formatSizeChip,
  isNearFinish,
  parseSize,
} from "../src/services/depletion.ts";
import { planShelfVariantMerge, type ShelfRow } from "../src/services/variantMerge.ts";

test("parseSize handles common labels", () => {
  assert.deepEqual(parseSize("50 ml"), { value: 50, unit: "ml" });
  assert.deepEqual(parseSize("1.5 L"), { value: 1.5, unit: "l" });
  assert.equal(parseSize("no size"), null);
});

test("finish date scales with usage and remaining percent", () => {
  const from = new Date("2026-01-01T12:00:00.000Z");
  const full = computeEstimatedFinishAt({
    sizeValue: 50,
    remainingPercent: 100,
    dailyUsageAmount: 1,
    from,
  });
  assert.ok(full && full.getTime() - from.getTime() === 50 * 86_400_000);

  const half = computeEstimatedFinishAt({
    sizeValue: 50,
    remainingPercent: 50,
    dailyUsageAmount: 2,
    from,
  });
  assert.ok(half && half.getTime() - from.getTime() === 12.5 * 86_400_000);
});

test("isNearFinish within seven days", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");
  assert.equal(isNearFinish("2026-06-05T12:00:00.000Z", 7, now), true);
  assert.equal(isNearFinish("2026-06-20T12:00:00.000Z", 7, now), false);
});

test("formatSizeChip falls back to Standard", () => {
  assert.equal(formatSizeChip(null, null), "Standard");
  assert.equal(formatSizeChip(30, "ml"), "30 ml");
});

test("one use decreases a larger container by a smaller percent", () => {
  const small = decreasePercentPerUse({ kindLabel: "Cleanser", sizeValue: 150, sizeUnit: "ml" });
  const large = decreasePercentPerUse({ kindLabel: "Cleanser", sizeValue: 473, sizeUnit: "ml" });
  assert.equal(small, 1.3);
  assert.ok(large < small);
  assert.equal(decreasePercentPerUse({ kindLabel: "Serum", sizeValue: 30, sizeUnit: "ml", productName: "Niacinamide" }), 1);
  assert.equal(decreasePercentPerUse({ kindLabel: "Sunscreen", sizeValue: 50, sizeUnit: "ml" }), 2.5);
});

test("merge plan combines duplicate shelf rows per user", () => {
  const shelves: ShelfRow[] = [
    { id: "s1", userId: "u1", variantId: "from", status: "active" },
    { id: "s2", userId: "u1", variantId: "to", status: "active" },
    { id: "s3", userId: "u2", variantId: "from", status: "active" },
  ];
  const plans = planShelfVariantMerge(shelves, "from", "to");
  assert.equal(plans.filter((p) => p.action === "merge-into-existing").length, 1);
  assert.equal(plans.filter((p) => p.action === "repoint").length, 1);
});