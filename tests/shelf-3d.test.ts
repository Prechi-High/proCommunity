import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("shelf 3D stage removed from app (deferred — browser crash)", () => {
  const shelf3dDir = path.resolve("src/components/shelf3d");
  assert.equal(
    fs.existsSync(shelf3dDir),
    false,
    "src/components/shelf3d should be removed",
  );

  const live = fs.readFileSync(path.resolve("src/components/motion/LiveRoutineShelf.tsx"), "utf8");
  assert.doesNotMatch(live, /Shelf3DStage/);
  assert.doesNotMatch(live, /@react-three/);
  assert.match(live, /ShelfTier/);
});

test("Routine page uses 2D LiveRoutineShelf without R3F entrance hook", () => {
  const routinePage = fs.readFileSync(path.resolve("src/pages/RoutinePage.tsx"), "utf8");
  assert.doesNotMatch(routinePage, /useRoutineTabEntranceKey/);
  assert.doesNotMatch(routinePage, /shelf3d/);
  assert.match(routinePage, /LiveRoutineShelf/);
  const tracker = fs.readFileSync(path.resolve("src/components/routine/RoutineTracker.tsx"), "utf8");
  assert.doesNotMatch(tracker, /shelf3d/);
  assert.doesNotMatch(tracker, /@react-three/);
  assert.match(tracker, /dueNow/);
  assert.match(tracker, /remainingPercent/);
});

test("ritual player still uses ProductVessel3D (not removed with shelf)", () => {
  const ritualCard = fs.readFileSync(
    path.resolve("src/components/motion/RitualStepCard.tsx"),
    "utf8",
  );
  assert.match(ritualCard, /ProductVessel3D/);

  const vessel = fs.readFileSync(
    path.resolve("src/components/motion/ProductVessel3D.tsx"),
    "utf8",
  );
  assert.doesNotMatch(vessel, /@react-three/);
});

test("store still persists shelf preset and layout fields for future 3D", () => {
  const types = fs.readFileSync(path.resolve("src/types/unmask.ts"), "utf8");
  assert.match(types, /presetId\?: ShelfPresetId/);
  assert.match(types, /layout\?: ShelfSlotPlacement/);
  const store = fs.readFileSync(path.resolve("src/store/useUnmaskStore.ts"), "utf8");
  assert.match(store, /setShelfLayout/);
  assert.match(store, /setShelfPreset/);
});

test("package.json has no react-three shelf-only dependencies", () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve("package.json"), "utf8"));
  assert.equal(pkg.dependencies["@react-three/fiber"], undefined);
  assert.equal(pkg.dependencies["@react-three/drei"], undefined);
  assert.equal(pkg.dependencies.three, undefined);
});