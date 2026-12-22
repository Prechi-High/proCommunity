import test from "node:test";
import assert from "node:assert/strict";
import {
  journeyRecordToTracked,
  mapLegacyToLifecycleStatus,
  mapLifecycleToLegacyStatus,
  findAuthorProductJourney,
  isServerJourneyId,
  mapServerMilestoneRows,
  nextJourneyRoutineSequence,
  rowToJourneyRecord,
  validateCircleRoutinePolicy,
} from "../src/lib/journeyCompat.ts";
import { validateJourneyReference, projectPublicJourneyLabel } from "../src/services/communityReferenceValidation.ts";
import { journeyEventToUpdateTitle } from "../src/services/journeyEvents.ts";

test("lifecycle ↔ legacy journey status mapping", () => {
  assert.equal(mapLifecycleToLegacyStatus("active"), "currently_using");
  assert.equal(mapLifecycleToLegacyStatus("ended"), "finished");
  assert.equal(mapLegacyToLifecycleStatus("finished"), "ended");
  assert.equal(mapLegacyToLifecycleStatus("currently_using"), "active");
});

test("rowToJourneyRecord parses no-timeframe journey", () => {
  const rec = rowToJourneyRecord({
    id: "j1",
    user_id: "u1",
    title: "Barrier recovery",
    target_type: "none",
    target_value: null,
    target_end_at: null,
    status: "active",
    started_at: "2025-01-01T00:00:00Z",
    visibility: "private",
    focus: ["calm redness"],
  });
  assert.equal(rec.targetType, "none");
  assert.equal(rec.targetValue, null);
  assert.deepEqual(rec.focus, ["calm redness"]);
});

test("12-week journey target maps to record", () => {
  const rec = rowToJourneyRecord({
    id: "j2",
    user_id: "u1",
    title: "12-week glow",
    target_type: "weeks",
    target_value: 12,
    target_end_at: "2025-04-01T00:00:00Z",
    status: "active",
    started_at: "2025-01-01T00:00:00Z",
    visibility: "private",
  });
  assert.equal(rec.targetValue, 12);
  assert.equal(rec.targetType, "weeks");
});

test("journeyRecordToTracked preserves compatibility product fields", () => {
  const tracked = journeyRecordToTracked(
    rowToJourneyRecord({
      id: "j3",
      user_id: "u1",
      title: "Goal only",
      target_type: "none",
      status: "active",
      started_at: "2025-01-01T00:00:00Z",
      visibility: "public",
      legacy_product_name: "Old Serum",
      legacy_brand: "Test",
    }),
    { authorName: "Sam", authorId: "u1", skinType: "Combination" },
  );
  assert.equal(tracked.productName, "Old Serum");
  assert.equal(tracked.lifecycleStatus, "active");
  assert.equal(tracked.status, "currently_using");
});

test("validateCircleRoutinePolicy enforces required circle routine", () => {
  const fail = validateCircleRoutinePolicy("required", { usingCircleRoutine: false });
  assert.equal(fail.ok, false);
  const pass = validateCircleRoutinePolicy("required", { usingCircleRoutine: true });
  assert.equal(pass.ok, true);
  assert.equal(validateCircleRoutinePolicy("open", { usingCircleRoutine: false }).ok, true);
});

test("nextJourneyRoutineSequence increments history", () => {
  assert.equal(nextJourneyRoutineSequence(0), 1);
  assert.equal(nextJourneyRoutineSequence(2), 3);
});

test("validateJourneyReference rejects private journey on public posts", () => {
  const journeys = [
    {
      id: "j-private",
      authorId: "u1",
      visibility: "private" as const,
      title: "Hidden",
      lifecycleStatus: "active" as const,
    },
  ] as import("../src/types/unmask.ts").TrackedJourney[];
  const fail = validateJourneyReference("j-private", journeys, "u1");
  assert.equal(fail.ok, false);
  const pub = validateJourneyReference(
    "j-public",
    [{ ...journeys[0], id: "j-public", visibility: "public" }],
    "u1",
  );
  assert.equal(pub.ok, true);
});

test("projectPublicJourneyLabel hides private journeys", () => {
  assert.equal(
    projectPublicJourneyLabel({ visibility: "private" } as import("../src/types/unmask.ts").TrackedJourney),
    "Unavailable",
  );
});

test("journeyEventToUpdateTitle maps lifecycle events", () => {
  assert.equal(journeyEventToUpdateTitle("journey.created"), "Journey started");
  assert.equal(journeyEventToUpdateTitle("journey.ended"), "Journey ended");
});

test("isServerJourneyId distinguishes UUID from legacy client ids", () => {
  assert.equal(isServerJourneyId("550e8400-e29b-41d4-a716-446655440000"), true);
  assert.equal(isServerJourneyId("j-1734567890"), false);
});

test("findAuthorProductJourney matches active product journey for author", () => {
  const journeys = [
    {
      id: "550e8400-e29b-41d4-a716-446655440000",
      authorId: "u1",
      productId: "prod-a",
      status: "currently_using" as const,
      lifecycleStatus: "active" as const,
    },
    {
      id: "j-old",
      authorId: "u1",
      productId: "prod-b",
      status: "finished" as const,
      lifecycleStatus: "ended" as const,
    },
  ] as import("../src/types/unmask.ts").TrackedJourney[];
  const match = findAuthorProductJourney(journeys, "prod-a", "u1");
  assert.equal(match?.id, "550e8400-e29b-41d4-a716-446655440000");
  assert.equal(findAuthorProductJourney(journeys, "prod-b", "u1"), undefined);
});

test("mapServerMilestoneRows maps journey_milestones rows", () => {
  const rows = mapServerMilestoneRows([
    {
      id: "m1",
      title: "Week 2",
      note: "Less redness",
      created_at: "2025-01-15T12:00:00Z",
      achieved_at: "2025-01-15T12:00:00Z",
    },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].label, "Week 2");
  assert.equal(rows[0].status, "Achieved");
});

test("ended journey maps to finished legacy status for UI", () => {
  const tracked = journeyRecordToTracked(
    rowToJourneyRecord({
      id: "j4",
      user_id: "u1",
      title: "Done",
      target_type: "none",
      status: "ended",
      ended_at: "2025-02-01T00:00:00Z",
      started_at: "2025-01-01T00:00:00Z",
      visibility: "private",
    }),
    { authorName: "Sam", authorId: "u1" },
  );
  assert.equal(tracked.status, "finished");
  assert.equal(tracked.lifecycleStatus, "ended");
});