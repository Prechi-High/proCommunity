import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { POST_BODY_MIN, POST_BODY_MIN_HINT, TAG_MENU_OPTIONS } from "../src/services/communityPostRules.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

test("Composer layout keeps Post, placeholder, toolbar, and the tag menu rules", () => {
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  const circleComposer = read("src/components/circles/CircleContentComposerSheet.tsx");
  const homePage = read("src/pages/HomePage.tsx");
  const editor = read("src/components/posts/ComposeBodyEditor.tsx");
  assert.equal(POST_BODY_MIN, 10);
  assert.equal(POST_BODY_MIN_HINT, "Add at least 10 characters.");
  assert.deepEqual(
    TAG_MENU_OPTIONS.map((option) => option.label),
    ["Products", "Routines", "Circles", "Journey", "Other Users"],
  );
  assert.match(compose, /disabled:opacity-40/);
  assert.match(compose, /data-tag-menu/);
  assert.match(compose, /data-compose-toolbar/);
  assert.match(compose, /data-compose-scroll/);
  assert.match(compose, /visualViewport/);
  assert.match(compose, /Everyone can reply\./);
  assert.match(compose, /POST_BODY_MIN_HINT/);
  assert.match(compose, /setTagMenuOpen\(\(openMenu\) => !openMenu\)/);
  assert.match(compose, /onAtCleared/);
  assert.match(compose, /pointerdown/);
  assert.match(compose, /Share skin type/);
  assert.equal((compose.match(/Save draft/g) || []).length, 2);
  assert.match(compose, /<Send size=\{17\} aria-hidden="true" \/>/);
  assert.match(compose, /<Globe size=\{20\} strokeWidth=\{2\} \/>/);
  assert.match(circleComposer, /<Send size=\{18\} aria-hidden="true" \/>/);
  assert.match(circleComposer, /aria-label="Upload video"/);
  assert.match(circleComposer, /chooseMentionTarget/);
  assert.match(circleComposer, /saveCommunityPost/);
  assert.match(circleComposer, /circle\?\.visibility === "public"/);
  assert.match(circleComposer, /visibility: circle\?\.visibility === "public" \? "circle_plus_unmask" : "circle_only"/);
  assert.match(circleComposer, /\["journey", "routine", "product", "user"\]/);
  assert.doesNotMatch(circleComposer, /capture="environment"/);
  assert.match(homePage, /<CircleFeedPost/);
  assert.match(editor, /What's happening\?|placeholder/);
  assert.match(editor, /data-empty/);
  assert.match(editor, /scrollbar-width:none/);
  assert.match(editor, /caret-transparent/);
  assert.match(editor, /menuOpen/);
  assert.doesNotMatch(compose, /Package size=\{20\}/);
});
