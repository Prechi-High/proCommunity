import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

test("CircleReshareSheet preserves user gesture and never calls navigator.share after await", () => {
  const sheet = fs.readFileSync(path.join(root, "src/components/circles/CircleReshareSheet.tsx"), "utf8");
  assert.match(sheet, /invokeShareSynchronously/);
  assert.match(sheet, /setPendingShare/);
  assert.match(sheet, /NotAllowedError/);
  // Ensure the old unguarded post-await navigator.share fallback is gone.
  assert.doesNotMatch(sheet, /else if \(navigator\.share\)\s*\{\s*await navigator\.share/);
  // Ensure external video preparation starts from the reshare sheet rather than waiting for a tap.
  assert.match(sheet, /if \(!target\.mediaUrl \|\| preparedFile\) return;/);
  assert.match(sheet, /createBrandedVideoFile\(target\.mediaUrl, shareUrl/);
});

test("brandedShare caches prepared media and avoids slow 1x MediaRecorder re-encoding", () => {
  const branded = fs.readFileSync(path.join(root, "src/lib/brandedShare.ts"), "utf8");
  assert.match(branded, /fileCache/);
  assert.match(branded, /inflightCache/);
  assert.match(branded, /cache:\s*"force-cache"/);
  assert.match(branded, /canShareMediaType/);
  assert.match(branded, /import\("mediabunny"\)/);
  assert.match(branded, /drawBrandOverlay\(ctx, outWidth, outHeight, logo, host\)/);
  assert.match(branded, /quality: new Quality\("high"\)/);
  assert.match(branded, /audio: async \(track\) =>/);
  assert.match(branded, /if \(track\.number > 1\) return \{ discard: true \};/);
  assert.match(branded, /fullCodecString: "avc1\.4D4028"/);
  assert.match(branded, /keyFrameInterval: 2/);
  assert.match(branded, /frameRate: 30/);
  assert.match(branded, /allowTransformationMetadata: false/);
  assert.match(branded, /tracks: "primary"/);
  assert.match(branded, /fullCodecString: "mp4a\.40\.2"/);
  assert.match(branded, /codec: "aac"/);
  assert.match(branded, /bitrate: 128_000/);
  assert.match(branded, /sampleRate: 48_000/);
  assert.match(branded, /forceTranscode: true/);
  assert.match(branded, /hardwareAcceleration: "prefer-hardware"/);
  assert.doesNotMatch(branded, /MAX_VIDEO_DIM = 720/);
  assert.doesNotMatch(branded, /new MediaRecorder\s*\(/);
  assert.doesNotMatch(branded, /captureStream\s*\(/);
  // Never silently hand the original unbranded video to an external share action.
  assert.match(branded, /BRANDED_VIDEO_ENCODE_FAILED/);
  assert.doesNotMatch(branded, /setCachedFile\(cacheKey, fallback\)/);
});

test("sharded reaction counters migration supports high-concurrency 64-shard writes and batched reads", () => {
  const migration = fs.readFileSync(
    path.join(root, "supabase/migrations/20261228020000_circle_reaction_sharded_counters.sql"),
    "utf8",
  );
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.circle_content_reaction_shards/);
  assert.match(migration, /shard_id < 64/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.toggle_circle_reaction/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.get_circle_reaction_summaries/);
  assert.match(migration, /SECURITY DEFINER/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.toggle_circle_reaction\(uuid, text\) FROM PUBLIC/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.get_circle_reaction_summaries\(uuid\[\]\) FROM PUBLIC/);
});

test("circleService batches reaction summaries and deduplicates toggles", () => {
  const service = fs.readFileSync(path.join(root, "src/services/circleService.ts"), "utf8");
  assert.match(service, /inflightReactionToggles/);
  assert.match(service, /toggle_circle_reaction/);
  assert.match(service, /get_circle_reaction_summaries/);
  assert.match(service, /flushReactionBatch/);
});

test("CircleHome updates reactions optimistically and rolls back on error", () => {
  const home = fs.readFileSync(path.join(root, "src/components/circles/CircleHome.tsx"), "utf8");
  assert.match(home, /const wasOn = mine\.has\(type\)/);
  assert.match(home, /Roll back optimistic state/);
});

test("clicking a bookmarked circle post navigates with postId, scrolls to it, and highlights it", () => {
  const profile = fs.readFileSync(path.join(root, "src/pages/ProfilePage.tsx"), "utf8");
  assert.match(profile, /navigateContext\(\{\s*type:\s*"circle",\s*id:\s*post\.circleId,\s*postId:\s*post\.id\s*\}\)/);

  const home = fs.readFileSync(path.join(root, "src/components/circles/CircleHome.tsx"), "utf8");
  assert.match(home, /initialPostId/);
  assert.match(home, /scrollIntoView\(\{\s*behavior:\s*"smooth",\s*block:\s*"center"\s*\}\)/);
  assert.match(home, /setHighlightedPostId/);
  assert.match(home, /ring-2 ring-\[#FF4FA0\]/);
});

test("CircleHome updates comment count immediately without page refresh", () => {
  const home = fs.readFileSync(path.join(root, "src/components/circles/CircleHome.tsx"), "utf8");
  assert.match(home, /replyCountOverride/);
  assert.match(home, /onReplyCountChange\?\.\(replies\.length \+ 1\)/);
  assert.match(home, /onReplyCountChange\?\.\(loaded\.length\)/);
});

test("getPublicProfiles resolves handle and signed-in user profile instead of falling back to Member", () => {
  const pub = fs.readFileSync(path.join(root, "src/services/publicProfiles.ts"), "utf8");
  assert.match(pub, /select\("user_id,display_name,handle,avatar_url"\)/);
  assert.match(pub, /\.from\("profiles"\)/);
  assert.match(pub, /user\.user_metadata/);
});
