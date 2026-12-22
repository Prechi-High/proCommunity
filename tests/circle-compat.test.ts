import test from "node:test";
import assert from "node:assert/strict";
import {
  isUuidId,
  rowToCircleListItem,
  storyIsActive,
  validateActivityReferences,
} from "../src/lib/circleCompat.ts";

test("validateActivityReferences enforces canonical FKs per activity type", () => {
  assert.equal(validateActivityReferences({ type: "routine", routineId: "r1" }).ok, true);
  assert.equal(validateActivityReferences({ type: "routine" }).ok, false);
  assert.equal(
    validateActivityReferences({ type: "journey", circleJourneyId: "cj1" }).ok,
    true,
  );
  assert.equal(validateActivityReferences({ type: "product", productId: "p1" }).ok, true);
  assert.equal(validateActivityReferences({ type: "product" }).ok, false);
  assert.equal(validateActivityReferences({ type: "event" }).ok, true);
});

test("storyIsActive respects expiry", () => {
  const future = new Date(Date.now() + 3600_000).toISOString();
  const past = new Date(Date.now() - 3600_000).toISOString();
  assert.equal(
    storyIsActive({ type: "story", status: "published", expires_at: future }),
    true,
  );
  assert.equal(storyIsActive({ type: "story", status: "published", expires_at: past }), false);
  assert.equal(storyIsActive({ type: "moment", status: "published", expires_at: null }), false);
});

test("rowToCircleListItem maps server row to UI circle", () => {
  const c = rowToCircleListItem({
    id: "00000000-0000-4000-8000-000000000001",
    owner_id: "00000000-0000-4000-8000-000000000099",
    name: "Barrier Club",
    description: "Daily barrier support",
    tagline: "Gentle wins",
    topic: "Skincare",
    visibility: "public",
    status: "active",
    member_count: 42,
    cover_path: "covers/test.webp",
  });
  assert.equal(c.name, "Barrier Club");
  assert.equal(c.memberCount, 42);
  assert.match(c.coverImage, /circle-media\/covers\/test\.webp/);
});

test("isUuidId detects persisted circle ids", () => {
  assert.equal(isUuidId("circle-tara"), false);
  assert.equal(isUuidId("00000000-0000-4000-8000-000000000001"), true);
});