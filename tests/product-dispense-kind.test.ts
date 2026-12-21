import assert from "node:assert/strict";
import test from "node:test";
import { inferDispenseKind } from "../src/components/motion/productDispenseKind.ts";

test("inferDispenseKind distinguishes powder and liquid forms", () => {
  assert.equal(inferDispenseKind("Loose Setting Powder"), "powder");
  assert.equal(inferDispenseKind("Pressed Bronzer Palette"), "powder");
  assert.equal(inferDispenseKind("Hydrating Serum"), "liquid");
  assert.equal(inferDispenseKind("Dry shampoo"), "liquid");
});