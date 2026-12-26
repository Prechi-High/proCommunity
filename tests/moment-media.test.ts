import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  beatFromStyles,
  formatClock,
  isVideoSource,
  stylesForBeat,
} from "../src/components/moments/momentMedia.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

test("A blob video URL is treated as video when the stored media type is video", () => {
  assert.equal(isVideoSource("blob:https://unmaskers.live/abc", "video"), true);
  assert.equal(isVideoSource("blob:https://unmaskers.live/abc"), false);
  assert.equal(isVideoSource("https://cdn.example/clip.mp4?token=1"), true);
});

test("Just Post beats round-trip through moment styles", () => {
  assert.deepEqual(stylesForBeat("Just post"), ["beat:Just post"]);
  assert.equal(beatFromStyles(["beat:Just post"]), "Just post");
  assert.equal(beatFromStyles([]), undefined);
});

test("Clip clocks use the real duration instead of a fixed 58 second bar", () => {
  assert.equal(formatClock(24), "0:24");
  assert.equal(formatClock(72), "1:12");
  assert.equal(formatClock(Number.NaN), "0:00");
});

test("Discover search loads people while typing and lists matching moments", () => {
  const discover = read("src/pages/DiscoverPage.tsx");
  assert.doesNotMatch(discover, /stage !== "search"/);
  assert.match(discover, /moments=\{filteredSearchMoments\}/);
  assert.match(read("src/components/discover/DiscoverSearchResults.tsx"), /onSelectMoment/);
});

test("Notification loads use GET, collage dots stay tappable, and profiles open", () => {
  assert.match(read("src/services/inAppNotifications.ts"), /method: "GET"/);
  assert.match(read("src/components/moments/MomentMediaStage.tsx"), /bottom-52/);
  assert.match(read("src/components/moments/MomentMediaStage.tsx"), /onDurationChange/);
  assert.match(read("src/App.tsx"), /<CreatorProfileOverlay \/>/);
  assert.match(read("src/components/views/ContextViews.tsx"), /Save moment/);
  assert.match(read("src/navigation/useDeepLinks.ts"), /\/moment\//);
});

test("Home Content opens a moment, circle strips show video frames, and blocked product photos use a loadable URL", () => {
  assert.match(read("src/pages/HomePage.tsx"), /id === "contests"/);
  assert.match(read("src/pages/HomePage.tsx"), /type: "moment"/);
  assert.match(read("src/components/circles/CircleHome.tsx"), /MomentThumb/);
  assert.match(read("src/components/circles/CircleHome.tsx"), /mediaType=\{moment\.media\[0\]\.media_type\}/);
  assert.doesNotMatch(read("src/components/circles/CircleHome.tsx"), /media_type === "image"/);
  assert.match(read("src/components/moments/MomentThumb.tsx"), /currentTime/);
  assert.match(read("src/services/productImageUrl.ts"), /caretobeauty\.com/);
  assert.match(read("src/components/ui/Primitives.tsx"), /loadableProductImage/);
});

test("Profile moment player no longer hardcodes the fake scrubber or routine chip", () => {
  const profile = read("src/pages/ProfilePage.tsx");
  assert.doesNotMatch(profile, /0:58/);
  assert.doesNotMatch(profile, /Routine Update/);
  assert.match(profile, /Log out/);
  assert.match(read("src/components/views/ContextViews.tsx"), /Log out/);
});
