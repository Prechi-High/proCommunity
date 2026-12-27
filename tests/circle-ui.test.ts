import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("circle live UI components are wired into app shells", () => {
  const root = process.cwd();
  const ctx = fs.readFileSync(path.join(root, "src/components/views/ContextViews.tsx"), "utf8");
  assert.match(ctx, /CircleLiveHub/);
  const studio = fs.readFileSync(path.join(root, "src/pages/CreatorStudioPage.tsx"), "utf8");
  assert.match(studio, /circle-create-activity/);
  assert.match(studio, /CreateCircleActivityWizard/);
  const sheets = fs.readFileSync(path.join(root, "src/components/sheets/GlobalSheets.tsx"), "utf8");
  assert.match(sheets, /CircleContentComposerSheet/);
});

test("circleService includes leave and community content helpers", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "src/services/circleService.ts"), "utf8");
  assert.match(src, /leaveCircle/);
  assert.match(src, /listCircleQuestionsAndExperiences/);
  assert.match(src, /listCircleContentReplies/);
  assert.match(src, /addCircleContentReply/);
  const home = fs.readFileSync(path.join(process.cwd(), "src/components/circles/CircleHome.tsx"), "utf8");
  assert.match(home, /CircleContentThread/);
  const thread = fs.readFileSync(path.join(process.cwd(), "src/components/circles/CircleContentThread.tsx"), "utf8");
  assert.match(thread, /SharedRoutineCard/);
  assert.match(src, /getCircleActivity/);
  assert.match(src, /listMyCircles/);
});

test("hydrate loads server-backed circles for signed-in users", () => {
  const store = fs.readFileSync(path.join(process.cwd(), "src/store/useUnmaskStore.ts"), "utf8");
  assert.match(store, /refreshMyCirclesFromServer/);
  assert.match(store, /ensureCircleLoaded/);
  assert.match(store, /joinCircleOnServer/);
});

test("circle posts resolve and render attached journeys and routines dynamically", () => {
  const root = process.cwd();
  const home = fs.readFileSync(path.join(root, "src/components/circles/CircleHome.tsx"), "utf8");
  assert.match(home, /get_circle_post_attachments/);
  assert.match(home, /resolveJourneyCard/);
  assert.match(home, /resolveRoutineCard/);
  assert.match(home, /function PostAttachments/);
  assert.match(home, /SharedRoutineCard/);

  const composer = fs.readFileSync(path.join(root, "src/components/circles/CircleContentComposerSheet.tsx"), "utf8");
  assert.match(composer, /Journey attached/);
  assert.match(composer, /Routine attached/);

  const migration = fs.readFileSync(
    path.join(root, "supabase/migrations/20261227233000_circle_post_attachments_read.sql"),
    "utf8",
  );
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.get_circle_post_attachments/);
  assert.match(migration, /circle_can_read_content/);
});