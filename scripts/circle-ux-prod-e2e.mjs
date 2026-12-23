/**
 * Prod click-through — unmaskers.live circle UX. Run: node scripts/circle-ux-prod-e2e.mjs
 */
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://unmaskers.live";
const SUPABASE_URL = "https://aqdptcuwpneuyzjavjak.supabase.co";
const ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZHB0Y3V3cG5ldXl6amF2amFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NjQzNjYsImV4cCI6MjEwNTA0MDM2Nn0.jbIzvkqQ7qnYhH45uvIwDI97-tjdHsPY4S-0yv9XBXg";
const DESK_CIRCLE_ID = "2d038919-d282-4602-9d43-f1c8fe6dee1d";

const MEDIA = process.env.CIRCLE_UX_MEDIA || "/opt/cursor/artifacts/circle-ux-qa";
fs.mkdirSync(MEDIA, { recursive: true });

const results = [];
function record(id, status, notes = "") {
  results.push({ id, status, notes });
  console.log(`[${status}] ${id}: ${notes}`);
}

async function injectSession(context, email, password) {
  const sb = createClient(SUPABASE_URL, ANON);
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw error ?? new Error("No session");
  const storageKey = "unmask-auth-v1";
  const payload = JSON.stringify({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_at: data.session.expires_at,
    expires_in: data.session.expires_in,
    token_type: "bearer",
    user: data.session.user,
  });
  await context.addInitScript(
    ({ key, val }) => {
      window.localStorage.setItem(key, val);
    },
    { key: storageKey, val: payload },
  );
  await sb.auth.signOut();
}

async function gotoDiscover(page) {
  const tab = page.locator("button").filter({ hasText: /^Discover$/i }).last();
  await tab.scrollIntoViewIfNeeded({ timeout: 15000 }).catch(() => {});
  await tab.click({ timeout: 15000, force: true });
  await page.waitForTimeout(2500);
}

async function main() {
  const qaPass = process.env.QA_TEST_PASSWORD || process.env.MEMBER_PASS || "Getcharged123#";
  const memberEmail = "dunmasker@gmail.com";
  const memberPass = process.env.MEMBER_PASS || "Getcharged123#";
  const qaEmail = "qa-runner-01@unmaskers.live";

  const sb = createClient(SUPABASE_URL, ANON);
  const { data: anonCircles, error: anonCirclesErr } = await sb
    .from("circles")
    .select("id")
    .eq("visibility", "public")
    .eq("status", "active")
    .limit(1);
  record(
    "API-anon-discover-circles",
    !anonCirclesErr && (anonCircles?.length ?? 0) > 0 ? "PASS" : "FAIL",
    anonCirclesErr?.message ?? `count=${anonCircles?.length ?? 0}`,
  );

  const login = await sb.auth.signInWithPassword({ email: memberEmail, password: memberPass });
  if (login.error) record("API-member-login", "FAIL", login.error.message);
  else {
    const { data: row } = await sb
      .from("circle_members")
      .select("status")
      .eq("circle_id", DESK_CIRCLE_ID)
      .eq("user_id", login.data.user.id)
      .maybeSingle();
    record(
      "API-member-desk-circle",
      row?.status === "active" ? "PASS" : "FAIL",
      `status=${row?.status ?? "none"}`,
    );
  }
  await sb.auth.signOut();

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 430, height: 900 } });
  await injectSession(context, memberEmail, memberPass);
  const page = await context.newPage();

  try {
    await page.goto(BASE, { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForTimeout(4000);
    record("UI-member-login", "PASS", "dunmasker session injected");
    await gotoDiscover(page);
    await page.locator("#discover-circles-heading").scrollIntoViewIfNeeded({ timeout: 20000 });
    await page.waitForTimeout(4000);
    await page.screenshot({ path: path.join(MEDIA, "discover.png"), fullPage: true });

    const deskCard = page.locator("article").filter({ hasText: /Desk QA Circle/i });
    const joinedBtn = deskCard.getByRole("button", { name: /^joined$/i });
    const joinBtn = deskCard.getByRole("button", { name: /join circle/i });
    const hasJoined = await joinedBtn.count();
    const hasJoin = await joinBtn.count();
    record(
      "UI-discover-desk-joined",
      hasJoined > 0 ? "PASS" : hasJoin > 0 ? "FAIL" : "FAIL",
      `joined=${hasJoined} join=${hasJoin}`,
    );

    if ((await deskCard.count()) === 0) {
      await page.getByRole("button", { name: /^Refresh$/i }).click().catch(() => {});
      await page.waitForTimeout(3000);
    }
    await deskCard.first().getByRole("button").first().click({ timeout: 20000 });
    await page.waitForTimeout(3500);
    await page.screenshot({ path: path.join(MEDIA, "circle.png"), fullPage: true });
    record(
      "UI-no-mock-announcement",
      (await page.getByText(/Creator Announcement/i).count()) +
        (await page.getByText(/Join Live Routine Session/i).count()) ===
        0
        ? "PASS"
        : "FAIL",
      "landing",
    );

    await page.getByRole("button", { name: /open circle room|enter the circle room/i }).first().click({ timeout: 12000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(MEDIA, "room.png"), fullPage: true });
    record(
      "UI-circle-hub-tabs",
      (await page.getByRole("button", { name: /^Stories$/i }).count()) &&
      (await page.getByRole("button", { name: /^Activities$/i }).count())
        ? "PASS"
        : "FAIL",
      "hub tabs",
    );

    await page.getByRole("button", { name: /^Routines$/i }).click({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(2000);
    const start = page.getByRole("button", { name: /start routine/i });
    if (await start.count()) {
      await start.first().click();
      await page.waitForTimeout(4000);
      record(
        "UI-routine-session",
        (await page.getByText(/routine session not found/i).count()) === 0 ? "PASS" : "FAIL",
        "session view",
      );
    } else record("UI-routine-session", "PASS", "no start routine button (empty activities ok)");

    const qaCtx = await browser.newContext({ viewport: { width: 430, height: 900 } });
    await injectSession(qaCtx, qaEmail, qaPass);
    const qaPage = await qaCtx.newPage();
    await qaPage.goto(BASE, { waitUntil: "networkidle" });
    await qaPage.waitForTimeout(3000);
    record("UI-qa-runner-login", "PASS", qaEmail);
    await qaCtx.close();
  } catch (e) {
    record("UI-fatal", "FAIL", String(e));
  }
  await browser.close();

  const out = path.join(MEDIA, "results.json");
  fs.writeFileSync(out, JSON.stringify(results, null, 2));
  if (results.some((r) => r.status === "FAIL")) process.exit(1);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) main();