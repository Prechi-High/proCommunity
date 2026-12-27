import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { INLINE_TAG_THUMB_PX, tagDisplayLabel } from "../src/services/communityPostRules.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

function extractMobilePillNavBlock(shell: string): string {
  const start = shell.indexOf("{/* Mobile pill navigation:");
  const end = shell.indexOf("</nav>", start);
  assert.ok(start >= 0 && end > start);
  return shell.slice(start, end + "</nav>".length);
}

const MOBILE_PILL_NAV_SNAPSHOT = extractMobilePillNavBlock(read("src/components/shell/AppShell.tsx"));

test("Home feed does not duplicate the app bar title or bell", () => {
  const home = read("src/pages/HomePage.tsx");
  assert.doesNotMatch(home, /<h1[^>]*>\s*Home\s*<\/h1>/);
  assert.doesNotMatch(home, /from "lucide-react".*Bell/s);
  assert.doesNotMatch(home, /setNotificationsOpen/);
  const shell = read("src/components/shell/AppShell.tsx");
  assert.match(shell, /Notifications/);
  assert.match(shell, /<Bell size=\{20\}/);
});

test("Category row keeps a 16 px inset and 44 px chip height at 390 px", () => {
  const home = read("src/pages/HomePage.tsx");
  assert.match(home, /data-category-row="true"/);
  assert.match(home, /-mx-4 px-4/);
  assert.match(home, /min-h-\[44px\]/);
  assert.match(home, /Routines/);
  assert.match(home, /scroll-ps-4/);
});

test("Inline tags use rose accent, semibold type, and 16 px bracketed thumbnails", () => {
  const visuals = read("src/components/posts/TagVisuals.tsx");
  assert.equal(INLINE_TAG_THUMB_PX, 16);
  assert.match(visuals, /INLINE_ACCENT/);
  assert.match(visuals, /#7D1A24/);
  assert.match(visuals, /#C4949B/);
  assert.match(visuals, /font-semibold/);
  assert.match(visuals, /data-tag-bracket="true"/);
  assert.match(visuals, /bracket/);
  assert.match(visuals, /INLINE_TAG_THUMB_PX/);
});

test("Routine and journey inline labels stay @myroutines and @myjourneys", () => {
  assert.equal(tagDisplayLabel({ type: "routine", available: true, name: "Morning Glow" }), "@myroutines");
  assert.equal(tagDisplayLabel({ type: "journey", available: true, name: "Week 2" }), "@myjourneys");
  const visuals = read("src/components/posts/TagVisuals.tsx");
  assert.match(visuals, /inlineTagLabel/);
  assert.match(visuals, /tagDisplayLabel\(tag\)/);
});

test("Feed author avatars use AuthorAvatar with initials fallback", () => {
  const feed = read("src/components/posts/CommunityPostViews.tsx");
  assert.match(feed, /AuthorAvatar/);
  assert.match(feed, /CommunityFeedCard/);
  const feedCard = feed.slice(feed.indexOf("export function CommunityFeedCard"), feed.indexOf("function UnavailablePanel"));
  assert.doesNotMatch(feedCard, /SafeImage src=\{post\.authorAvatar\}/);
  const primitives = read("src/components/ui/Primitives.tsx");
  assert.match(primitives, /data-author-avatar="initials"/);
  assert.match(primitives, /authorInitials/);
});

test("Home feed scroll area clears the floating pill navigation", () => {
  const home = read("src/pages/HomePage.tsx");
  assert.match(home, /data-home-feed="true"/);
  assert.match(home, /pb-\[calc\(58px\+2\.5rem\+env\(safe-area-inset-bottom,0px\)\)\]/);
});

test("Mobile pill navigation markup is unchanged", () => {
  const shell = read("src/components/shell/AppShell.tsx");
  const block = extractMobilePillNavBlock(shell);
  assert.equal(block, MOBILE_PILL_NAV_SNAPSHOT);
});

test("Feed cards render attachment stacks with stopPropagation for tag taps", () => {
  const feed = read("src/components/posts/CommunityPostViews.tsx");
  assert.match(feed, /PostTagStack/);
  assert.match(feed, /stopPropagation/);
  assert.match(feed, /onTagClick=\{openTag\}/);
});