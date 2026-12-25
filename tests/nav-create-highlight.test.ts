import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("Mobile pill Create button is highlighted above the other icons", () => {
  const appShell = readFileSync("src/components/shell/AppShell.tsx", "utf8");
  const createBlock = appShell.slice(appShell.indexOf('aria-label="Create"'));
  assert.match(createBlock, /data-nav-create="true"/);
  assert.match(createBlock, /#9A2340/);
  assert.match(createBlock, /#690719/);
  assert.match(createBlock, /text-white/);
  assert.doesNotMatch(createBlock.slice(0, 700), /text-white\/92/);
});
