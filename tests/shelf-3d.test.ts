import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("shelf3d module exposes templates, finishes, and R3F stage", () => {
  const index = fs.readFileSync(path.resolve("src/components/shelf3d/index.ts"), "utf8");
  assert.match(index, /Shelf3DStage/);
  assert.match(index, /useRoutineTabEntranceKey/);

  const constants = fs.readFileSync(path.resolve("src/components/shelf3d/constants.ts"), "utf8");
  assert.match(constants, /stand-organic/);
  assert.match(constants, /wall-niche/);
  assert.match(constants, /boutique-vitrine/);
  assert.match(constants, /lacquer-black-brass/);
  assert.match(constants, /walnut-oil-brass/);
});

test("device quality tier disables dynamic shadows on mid", () => {
  const dq = fs.readFileSync(path.resolve("src/components/shelf3d/deviceQuality.ts"), "utf8");
  assert.match(dq, /dynamicShadows: false/);
  assert.match(dq, /maxProducts/);
});

test("cinematic respects reduced motion timing", () => {
  const cinematic = fs.readFileSync(path.resolve("src/components/shelf3d/useShelfCinematic.ts"), "utf8");
  assert.match(cinematic, /2500/);
  assert.match(cinematic, /300/);
  assert.match(cinematic, /useUnmaskReducedMotion/);
});

test("Routine page wires 3D shelf entrance and cabinet", () => {
  const routinePage = fs.readFileSync(path.resolve("src/pages/RoutinePage.tsx"), "utf8");
  assert.match(routinePage, /useRoutineTabEntranceKey/);
  assert.match(routinePage, /variant="compact"/);
  assert.match(routinePage, /variant="cabinet"/);
  assert.match(routinePage, /filterProductIds/);

  const live = fs.readFileSync(path.resolve("src/components/motion/LiveRoutineShelf.tsx"), "utf8");
  assert.match(live, /Shelf3DStage/);
});

test("store persists shelf preset and layout fields", () => {
  const types = fs.readFileSync(path.resolve("src/types/unmask.ts"), "utf8");
  assert.match(types, /presetId\?: ShelfPresetId/);
  assert.match(types, /layout\?: ShelfSlotPlacement/);
  const store = fs.readFileSync(path.resolve("src/store/useUnmaskStore.ts"), "utf8");
  assert.match(store, /setShelfLayout/);
  assert.match(store, /setShelfPreset/);
});

test("buildShelfWorldFromItems preserves shelf 3D user fields", () => {
  const layout = fs.readFileSync(path.resolve("src/services/shelfWorldLayout.ts"), "utf8");
  assert.match(layout, /\.\.\.existing/);
  assert.match(layout, /existing\?\.layout/);
  assert.doesNotMatch(layout, /return \{ zones, decor \}/);
});

test("drag suppresses accidental product navigation after pointer up", () => {
  const proxy = fs.readFileSync(
    path.resolve("src/components/shelf3d/ShelfProductProxy.tsx"),
    "utf8",
  );
  assert.match(proxy, /suppressSelectUntil/);
  assert.match(proxy, /300/);
});

test("package.json includes react-three-fiber stack", () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve("package.json"), "utf8"));
  assert.ok(pkg.dependencies["@react-three/fiber"]);
  assert.ok(pkg.dependencies["@react-three/drei"]);
  assert.ok(pkg.dependencies.three);
});