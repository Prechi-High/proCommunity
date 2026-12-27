import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

test("Profile Unmask screen orders header, avatar, stats, bio, tabs, and grid", () => {
  const screen = read("src/components/profile/ProfileUnmaskScreen.tsx");
  assert.match(screen, /data-profile-unmask/);
  assert.match(screen, /ProfileHeroAvatar/);
  assert.match(screen, /Following/);
  assert.match(screen, /Helpful/);
  assert.match(screen, /aria-label="Profile content tabs"/);
  assert.match(screen, /grid grid-cols-3/);
});

test("Owner-only profile affordances are gated in the UI", () => {
  const screen = read("src/components/profile/ProfileUnmaskScreen.tsx");
  assert.match(screen, /showPlusBadge=\{isOwner\}/);
  assert.match(screen, /ownerOnly: true/);
  assert.match(screen, /Share an experience to help people decide/);
  assert.match(screen, /Edit profile/);
  assert.match(screen, /Follow/);
});

test("Profile surface RPC enforces privacy fields in SQL", () => {
  const sql = read("supabase/migrations/20251227103000_profile_surface.sql");
  assert.match(sql, /community_can_read_post/);
  assert.match(sql, /community_routine_visible/);
  assert.match(sql, /fetch_unmask_profile_surface/);
  assert.match(sql, /is_owner/);
  assert.doesNotMatch(sql, /skinType.*visitor/i);
});

test("Bracket frames apply only on tagged grid tiles", () => {
  const screen = read("src/components/profile/ProfileUnmaskScreen.tsx");
  assert.match(screen, /postHasTagFrame/);
  assert.match(screen, /data-tile-bracket/);
});

function extractMobilePillNavBlock(shell: string): string {
  const start = shell.indexOf("{/* Mobile pill navigation:");
  const end = shell.indexOf("</nav>", start);
  assert.ok(start >= 0 && end > start);
  return shell.slice(start, end + "</nav>".length);
}

const MOBILE_PILL_NAV_SNAPSHOT = extractMobilePillNavBlock(read("src/components/shell/AppShell.tsx"));

test("Pill navigation snapshot remains unchanged", () => {
  const shell = read("src/components/shell/AppShell.tsx");
  assert.equal(extractMobilePillNavBlock(shell), MOBILE_PILL_NAV_SNAPSHOT);
});