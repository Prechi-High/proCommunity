import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  firstCanonicalUuid,
  isCanonicalProductUuid,
  planShelfVariantResolution,
  shelfAddFailureMessage,
  routineCreateFailureMessage,
} from "../src/services/productIdentity.ts";
import {
  defaultRoutineDetailPeriod,
  dueStepsForPeriod,
  filterStepsForPeriod,
  isRoutineStepDue,
  plannedEndPlusDays,
  routineDayProgressPercent,
  routineDraftError,
  routineTimelinePastDays,
  selectDueRoutineSteps,
} from "../src/services/routineSchedule.ts";
import type { RoutineStep } from "../src/types/unmask.ts";

const CATALOG_ID = "11111111-1111-4111-8111-111111111111";
const VARIANT_ID = "22222222-2222-4222-8222-222222222222";
const CATEGORY_ID = "33333333-3333-4333-8333-333333333333";

function step(partial: Partial<RoutineStep> & Pick<RoutineStep, "id">): RoutineStep {
  return {
    order: 1,
    productId: CATALOG_ID,
    productName: partial.id,
    brand: "Brand",
    image: "",
    instruction: "Apply",
    completedToday: false,
    ...partial,
  };
}

test("routine overview progress stays consistent with day pills", () => {
  assert.deepEqual(routineTimelinePastDays(2), [1]);
  assert.deepEqual(routineTimelinePastDays(1), []);
  assert.deepEqual(routineTimelinePastDays(5), [1, 2, 3, 4]);
  assert.deepEqual(routineTimelinePastDays(10), [6, 7, 8, 9]);
  assert.equal(routineDayProgressPercent(2, 30, "active"), 3);
  assert.equal(routineDayProgressPercent(1, 30, "active"), 0);
  assert.equal(routineDayProgressPercent(31, 30, "active"), 100);
});

test("default routine detail period follows local 16:00 boundary", () => {
  assert.equal(defaultRoutineDetailPeriod(new Date(2026, 0, 1, 8, 0)), "Morning");
  assert.equal(defaultRoutineDetailPeriod(new Date(2026, 0, 1, 15, 59)), "Morning");
  assert.equal(defaultRoutineDetailPeriod(new Date(2026, 0, 1, 16, 0)), "Evening");
  assert.equal(defaultRoutineDetailPeriod(new Date(2026, 0, 1, 22, 30)), "Evening");
});

test("provisional product ids are never treated as catalog uuids", () => {
  for (const id of [
    "candidate:caro-white-lightening-beauty-cream-500ml",
    "online:caro-white",
    "lens:abc123",
    "search:not-a-uuid",
    "",
    "11111111-1111-4111-8111-11111111111",
  ]) {
    assert.equal(isCanonicalProductUuid(id), false, id);
  }
  assert.equal(isCanonicalProductUuid(CATALOG_ID), true);
  assert.equal(firstCanonicalUuid("candidate:x", null, CATEGORY_ID), CATEGORY_ID);
  assert.equal(firstCanonicalUuid("online:x", "lens:y"), null);
});

test("Shelf resolution never looks up product_variants for non-uuid product ids", () => {
  for (const productId of [
    "candidate:caro-white-lightening-beauty-cream-500ml",
    "online:caro-white-lightening-beauty-cream-500ml",
    "lens:caro-white",
  ]) {
    const failed = planShelfVariantResolution({ productId, normalizedVariantId: null });
    assert.equal(failed.action, "fail");
    if (failed.action === "fail") {
      assert.match(failed.error, /couldn't add this product/i);
    }

    const badVariant = planShelfVariantResolution({
      productId,
      normalizedVariantId: "candidate:not-a-variant",
    });
    assert.equal(badVariant.action, "fail");
  }

  const resolved = planShelfVariantResolution({
    productId: "candidate:caro-white-lightening-beauty-cream-500ml",
    normalizedVariantId: VARIANT_ID,
  });
  assert.deepEqual(resolved, { action: "use-variant", variantId: VARIANT_ID });

  const catalogFallback = planShelfVariantResolution({
    productId: CATALOG_ID,
    normalizedVariantId: undefined,
  });
  assert.deepEqual(catalogFallback, { action: "lookup-catalog", productId: CATALOG_ID });
});

test("routine failure copy hides transport jargon", () => {
  assert.match(routineCreateFailureMessage(), /couldn't create your routine/i);
  assert.match(
    routineCreateFailureMessage("Edge Function returned a non-2xx status code"),
    /couldn't create your routine/i,
  );
  assert.equal(
    routineCreateFailureMessage("One or more selected products are not active on your Shelf."),
    "One or more selected products are not active on your Shelf.",
  );
});

test("Shelf failure copy hides uuid and transport errors", () => {
  assert.match(shelfAddFailureMessage(), /couldn't add this product/i);
  assert.match(
    shelfAddFailureMessage("invalid input syntax for type uuid"),
    /couldn't add this product/i,
  );
  assert.match(
    shelfAddFailureMessage("Edge Function returned a non-2xx status code"),
    /couldn't add this product/i,
  );
  assert.equal(
    shelfAddFailureMessage("Live catalog is busy. Please try again."),
    "Live catalog is busy. Please try again.",
  );
});

test("shelf service only queries product_variants by a planned catalog uuid", () => {
  const src = fs.readFileSync(path.resolve("src/services/shelfService.ts"), "utf8");
  assert.match(src, /planShelfVariantResolution/);
  assert.match(src, /Authorization: `Bearer \$\{accessToken\}`/);
  assert.match(src, /\.eq\("product_id", plan\.productId\)/);
  assert.doesNotMatch(src, /startsWith\("online:"\)/);
  assert.doesNotMatch(src, /eq\("product_id",\s*product\.id\)/);

  const catalog = fs.readFileSync(path.resolve("src/services/catalogService.ts"), "utf8");
  assert.match(catalog, /if \(!isCanonicalProductUuid\(id\)/);
});

test("due-only routine steps honor dueNow, weekday, interval, and section period", () => {
  const mondayMorning = new Date(2026, 11, 21, 9, 0, 0);
  const steps = [
    step({ id: "daily", frequencyType: "daily", sectionType: "morning", dueNow: true }),
    step({ id: "not-today", frequencyType: "weekly", weekdays: [0], sectionType: "morning", dueNow: false }),
    step({ id: "sunday", frequencyType: "weekly", weekdays: [0], sectionType: "night" }),
    step({ id: "monday", frequencyType: "weekly", weekdays: [1], sectionType: "night", dueNow: true }),
    step({
      id: "interval-off",
      frequencyType: "interval",
      intervalDays: 2,
      startAt: "2026-12-20T09:00:00",
      sectionType: "morning",
    }),
    step({ id: "completed-but-not-due", completedToday: true, dueNow: false, sectionType: "morning" }),
    step({ id: "session-not-due", sessionState: "not_due", frequencyType: "daily", sectionType: "morning" }),
    step({ id: "anytime", frequencyType: "anytime", sectionType: "anytime" }),
  ];

  const dueIds = selectDueRoutineSteps(steps, mondayMorning).map((item) => item.id);
  assert.deepEqual(dueIds, ["daily", "monday", "anytime"]);

  assert.equal(isRoutineStepDue(steps[1], mondayMorning), false);
  assert.equal(isRoutineStepDue(steps[4], mondayMorning), false);

  const morning = dueStepsForPeriod(steps, "Morning", mondayMorning).map((item) => item.id);
  const evening = dueStepsForPeriod(steps, "Evening", mondayMorning).map((item) => item.id);
  assert.deepEqual(morning, ["daily", "anytime"]);
  assert.deepEqual(evening, ["monday", "anytime"]);

  const nightOnly = filterStepsForPeriod(
    [step({ id: "night", sectionType: "night" })],
    "Morning",
  );
  assert.equal(nightOnly.length, 0);
});

test("extending a routine stores an ISO end later than now and the current plan", () => {
  const now = Date.parse("2026-12-21T00:00:00.000Z");
  const fromNow = plannedEndPlusDays(null, 14, now);
  assert.equal(fromNow, new Date(now + 14 * 86_400_000).toISOString());

  const laterPlan = "2026-12-30T00:00:00.000Z";
  const extended = plannedEndPlusDays(laterPlan, 14, now);
  assert.equal(extended, new Date(Date.parse(laterPlan) + 14 * 86_400_000).toISOString());
  assert.equal(Number.isNaN(Date.parse(extended)), false);
  assert.match(extended, /^\d{4}-\d{2}-\d{2}T/);
});

test("routine drafts require shelf products, unique items, and a category", () => {
  assert.match(
    routineDraftError({ shelfCount: 0, products: [] }) ?? "",
    /Shelf before creating/,
  );
  assert.match(
    routineDraftError({ shelfCount: 1, products: [] }) ?? "",
    /at least one Shelf product/,
  );
  assert.match(
    routineDraftError({
      shelfCount: 2,
      products: [
        { shelfItemId: "a", categoryId: CATEGORY_ID },
        { shelfItemId: "a", categoryId: CATEGORY_ID },
      ],
    }) ?? "",
    /already in this routine/,
  );
  assert.match(
    routineDraftError({
      shelfCount: 1,
      products: [{ shelfItemId: "a", categoryId: "" }],
    }) ?? "",
    /Choose a category/,
  );
  assert.equal(
    routineDraftError({
      shelfCount: 1,
      products: [{ shelfItemId: "a", categoryId: CATEGORY_ID }],
    }),
    null,
  );
});

test("Shelf and Routine screens mount the builder and due-step player", () => {
  const appShell = fs.readFileSync(path.resolve("src/components/shell/AppShell.tsx"), "utf8");
  assert.match(appShell, /<GlobalSheets \/>/);
  assert.match(appShell, /<CreateFlowSheets \/>/);

  const sheets = fs.readFileSync(path.resolve("src/components/sheets/GlobalSheets.tsx"), "utf8");
  assert.match(sheets, /<CreateRoutineHost \/>/);
  assert.doesNotMatch(sheets, /function AddShelfSheet/);
  assert.match(sheets, /MagneticShelfItem/);
  assert.match(sheets, /AnimatePresence/);

  const routinePage = fs.readFileSync(path.resolve("src/pages/RoutinePage.tsx"), "utf8");
  assert.match(routinePage, /CreateRoutineFlow/);
  assert.match(routinePage, /RoutineTracker/);
  assert.match(routinePage, /LiveRoutineShelf/);

  const tracker = fs.readFileSync(path.resolve("src/components/routine/RoutineTracker.tsx"), "utf8");
  assert.match(tracker, /dueNow/);
  assert.match(tracker, /decrementPercent/);
  assert.match(tracker, /Adjust level/);
  assert.match(tracker, /I've Used This|I&apos;ve Used This/);
  assert.doesNotMatch(tracker, /Mark as Done & Finish/);

  const ritualCard = fs.readFileSync(
    path.resolve("src/components/motion/RitualStepCard.tsx"),
    "utf8",
  );
  assert.match(ritualCard, /dispense/);
  assert.match(ritualCard, /vesselPercent/);

  const vessel = fs.readFileSync(
    path.resolve("src/components/motion/ProductVessel3D.tsx"),
    "utf8",
  );
  assert.doesNotMatch(vessel, /stiffness: 120/);

  assert.match(tracker, /Routine Completed!/);
  assert.match(tracker, /awardCheckinPoints/);
  assert.match(tracker, /Share My Check-in/);
  const detail = fs.readFileSync(path.resolve("src/components/routine/RoutineDetail.tsx"), "utf8");
  assert.match(detail, /plannedEndPlusDays/);
  assert.doesNotMatch(detail, /extendRoutine\(routine\.id,\s*14\)/);

  const flow = fs.readFileSync(path.resolve("src/components/sheets/AddShelfFlow.tsx"), "utf8");
  assert.match(flow, /isCanonicalProductUuid\(initialProductId\)/);
  assert.match(flow, /ShelfAddDetails/);
  assert.match(flow, /listCatalogVariants/);

  const shelf = fs.readFileSync(path.resolve("src/services/shelfService.ts"), "utf8");
  assert.match(shelf, /recompute_container_finish_date/);
  assert.match(shelf, /daily_usage_amount/);
});
