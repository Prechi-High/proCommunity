import test from "node:test";
import assert from "node:assert/strict";
import {
  lowProductNotificationsEnabled,
  nearFinishDedupeKey,
  parseNearFinishDedupeKey,
  containerEligibleForNearFinishAlert,
} from "../src/services/nearFinishNotify.ts";
import {
  AUTO_PROMOTION_MIN_DISTINCT_SUBMITTERS,
  evaluateAutoPromotion,
  parseEnrichJobPayload,
  parseRecomputeFinishPayload,
  enrichJobKey,
} from "../src/services/userSubmissionEnrich.ts";

test("evaluateAutoPromotion barcode or three submitters", () => {
  assert.equal(evaluateAutoPromotion({ barcodeVerified: true, distinctSubmitterCount: 1 }), true);
  assert.equal(
    evaluateAutoPromotion({
      barcodeVerified: false,
      distinctSubmitterCount: AUTO_PROMOTION_MIN_DISTINCT_SUBMITTERS,
    }),
    true,
  );
  assert.equal(
    evaluateAutoPromotion({
      barcodeVerified: false,
      distinctSubmitterCount: AUTO_PROMOTION_MIN_DISTINCT_SUBMITTERS - 1,
    }),
    false,
  );
});

test("job payload parsing", () => {
  assert.deepEqual(parseEnrichJobPayload({ product_id: "abc" }), { productId: "abc" });
  assert.equal(parseEnrichJobPayload({}), null);
  assert.deepEqual(parseRecomputeFinishPayload({ container_id: "c1" }), { containerId: "c1" });
  assert.equal(enrichJobKey("p1"), "enrich_user_submission:p1");
});

test("near-finish dedupe keys round-trip", () => {
  const key = nearFinishDedupeKey("11111111-1111-1111-1111-111111111111");
  assert.equal(
    parseNearFinishDedupeKey(key),
    "11111111-1111-1111-1111-111111111111",
  );
});

test("near-finish eligibility uses seven-day window", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");
  assert.equal(
    containerEligibleForNearFinishAlert("2026-06-05T12:00:00.000Z", 7, now),
    true,
  );
  assert.equal(
    containerEligibleForNearFinishAlert("2026-06-20T12:00:00.000Z", 7, now),
    false,
  );
});

test("low_product prefs respect global and routine scope", () => {
  assert.equal(lowProductNotificationsEnabled([], []), true);
  assert.equal(
    lowProductNotificationsEnabled([{ enabled: false }], ["r1"]),
    false,
  );
  assert.equal(
    lowProductNotificationsEnabled(
      [
        { enabled: true },
        { enabled: false, routineId: "r1" },
        { enabled: true, routineId: "r2" },
      ],
      ["r1", "r2"],
    ),
    true,
  );
});