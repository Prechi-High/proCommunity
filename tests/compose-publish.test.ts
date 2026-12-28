import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  OFFLINE_PUBLISH_MESSAGE,
  PUBLISH_FAILED_MESSAGE,
  clearWorkingDraft,
  humanPublishError,
  readSavedDrafts,
  readWorkingDraft,
  saveLocalDraft,
  writeWorkingDraft,
} from "../src/services/composePublish.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: (key: string) => {
      memory.delete(key);
    },
  },
});

test("Logged-out Post keeps the typed text and shows the sign-in prompt above the composer", () => {
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  const auth = read("src/components/auth/AuthModal.tsx");
  assert.match(compose, /writeWorkingDraft\(workingSnapshot\(\)\)/);
  assert.match(compose, /setAuthModalOpen\(true, "gateway", null\)/);
  assert.match(compose, /readWorkingDraft\(\)/);
  assert.match(compose, /z-\[80\]/);
  assert.match(auth, /z-\[90\]/);
  writeWorkingDraft({
    mode: "question",
    body: "My skin feels tight after cleansing.",
    attached: [],
    shareSkinType: false,
    draftId: null,
    updatedAt: new Date().toISOString(),
  });
  assert.equal(readWorkingDraft()?.body, "My skin feels tight after cleansing.");
});

test("Offline Post shows the readable message and keeps the text", () => {
  const message = humanPublishError(new TypeError("Failed to fetch"), false);
  assert.equal(message, OFFLINE_PUBLISH_MESSAGE);
  assert.equal(
    humanPublishError(new Error("column reference \"tag_type\" is ambiguous"), true),
    PUBLISH_FAILED_MESSAGE,
  );
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  assert.match(compose, /writePendingPublish/);
  assert.match(compose, /humanPublishError/);
  assert.doesNotMatch(compose, /err instanceof Error \? err\.message/);
});

test("Save draft stores the text, and it reappears under Drafts", () => {
  memory.clear();
  const saved = saveLocalDraft({
    mode: "question",
    body: "Draft text for the composer.",
    attached: [],
    shareSkinType: false,
    draftId: null,
    updatedAt: new Date().toISOString(),
  });
  const drafts = readSavedDrafts();
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0]?.id, saved.id);
  assert.equal(drafts[0]?.body, "Draft text for the composer.");
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  assert.match(compose, /aria-label=\{`Drafts \(\$\{localDrafts\.length \+ drafts\.length\}\)`\}/);
  assert.match(compose, /saveLocalDraft/);
  assert.match(compose, /setBody\(draft\.body\)/);
});

test("A successful publish clears the working draft so the next composer opens empty", () => {
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  assert.match(compose, /publishedClosed\.current = true/);
  assert.match(compose, /setBody\(""\)/);
  assert.match(compose, /if \(publishedClosed\.current\) \{\s*clearWorkingDraft\(\);/);
  writeWorkingDraft({
    mode: "question",
    body: "Already published question.",
    attached: [],
    shareSkinType: false,
    draftId: null,
    updatedAt: new Date().toISOString(),
  });
  clearWorkingDraft();
  assert.equal(readWorkingDraft(), null);
});

test("Closing with text shows the save-or-discard prompt", () => {
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  assert.match(compose, /Save as draft\?/);
  assert.match(compose, /Save draft/);
  assert.match(compose, /Discard/);
  assert.match(compose, /setClosePrompt\(true\)/);
  assert.match(compose, /discardAndClose/);
});
