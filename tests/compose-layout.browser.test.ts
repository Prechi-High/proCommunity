import test from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";
import { createClient } from "@supabase/supabase-js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 4177;
const SITE = `http://127.0.0.1:${PORT}`;
const ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZHB0Y3V3cG5ldXl6amF2amFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NjQzNjYsImV4cCI6MjEwNTA0MDM2Nn0.jbIzvkqQ7qnYhH45uvIwDI97-tjdHsPY4S-0yv9XBXg";

function password() {
  if (process.env.QA_TEST_PASSWORD) return process.env.QA_TEST_PASSWORD;
  try {
    return readFileSync("/tmp/qa-pass", "utf8").trim();
  } catch {
    return "";
  }
}

async function waitForServer(url: string) {
  const started = Date.now();
  while (Date.now() - started < 30000) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      /* still starting */
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Composer test server did not start");
}

async function signIn(page: Page) {
  const secret = password();
  assert.ok(secret, "QA_TEST_PASSWORD is required for the composer browser test");
  const client = createClient("https://aqdptcuwpneuyzjavjak.supabase.co", ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email: "qa-runner-01@unmaskers.live",
    password: secret,
  });
  assert.equal(error, null);
  assert.ok(data.session);
  await page.goto(SITE, { waitUntil: "domcontentloaded" });
  await page.evaluate((session) => {
    localStorage.setItem("unmask-auth-v1", JSON.stringify(session));
    localStorage.removeItem("unmask-compose-working-v1");
  }, data.session);
  await page.reload({ waitUntil: "networkidle" });
}

async function openComposer(page: Page) {
  await page.evaluate(() => localStorage.removeItem("unmask-compose-working-v1"));
  const create = page.getByRole("button", { name: "Create" }).first();
  if (await create.count()) await create.click();
  else await page.getByLabel("Create").click();
  await page.getByText("Ask a Question", { exact: true }).click();
  await page.locator("[data-compose-editor='true']").waitFor({ timeout: 15000 });
}

async function shrinkViewport(page: Page, height: number) {
  await page.evaluate((nextHeight) => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    Object.defineProperty(viewport, "height", { configurable: true, get: () => nextHeight });
    viewport.dispatchEvent(new Event("resize"));
  }, height);
  await page.waitForTimeout(200);
}

function visible(box: { y: number; height: number } | null, limit: number) {
  return !!box && box.y >= -1 && box.y + box.height <= limit + 1 && box.height > 0;
}

test("Composer tag menu, toolbar, Post, and placeholder stay usable with the keyboard open", async () => {
  let server: ChildProcess | null = null;
  const browser = await chromium.launch({ headless: true });
  try {
    server = spawn("npx", ["vite", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], {
      cwd: root,
      stdio: "ignore",
    });
    await waitForServer(SITE);

    for (const viewport of [
      { width: 390, height: 844, keyboard: 460 },
      { width: 360, height: 800, keyboard: 430 },
    ]) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      await signIn(page);
      await openComposer(page);
      await shrinkViewport(page, viewport.keyboard);

      const editor = page.locator("[data-compose-editor='true']");
      const placeholder = await editor.getAttribute("data-placeholder");
      assert.equal(placeholder, "What's happening?");
      assert.equal(await editor.getAttribute("data-empty"), "true");
      assert.equal(await editor.locator("svg, img").count(), 0);

      const post = page.getByRole("button", { name: "Post", exact: true });
      assert.equal(await post.isDisabled(), true);
      const saveDraft = page.getByRole("button", { name: "Save draft", exact: true });
      assert.equal(await saveDraft.isVisible(), true, `Save draft should be visible at ${viewport.width}`);
      const saveBox = await saveDraft.boundingBox();
      assert.ok(saveBox && saveBox.height <= 48, `Save draft should stay on one line at ${viewport.width}`);
      assert.ok((saveBox?.height || 0) >= 44, `Save draft should be at least 44px tall at ${viewport.width}`);
      const shareSkin = page.getByRole("button", { name: "Share skin type", exact: true });
      assert.equal(await shareSkin.isVisible(), true, `Share skin type should be visible at ${viewport.width}`);
      const title = page.getByRole("heading", { name: "What are you doing today?", exact: true });
      assert.equal(await title.isVisible(), true, `Composer title should be visible at ${viewport.width}`);
      assert.equal(await title.innerText(), "What are you doing today?");
      assert.equal(await title.evaluate((node) => node.scrollWidth <= node.clientWidth + 1), true, `Composer title should not be clipped at ${viewport.width}`);
      const experienceTab = page.getByRole("button", { name: "Sharing an Experience", exact: true });
      await experienceTab.click();
      assert.equal(await experienceTab.getAttribute("aria-pressed"), "true");
      const questionTab = page.getByRole("button", { name: "Asking a Question", exact: true });
      await questionTab.click();
      assert.equal(await questionTab.getAttribute("aria-pressed"), "true");
      await editor.click();
      await page.keyboard.type("123456789");
      assert.equal(await post.isDisabled(), true);
      await page.keyboard.type("0");
      assert.equal(await post.isDisabled(), false);

      await editor.click();
      await page.keyboard.press("Control+A");
      await page.keyboard.type("My skin feels tight after cleansing @");
      const menu = page.locator("[data-tag-menu='true']");
      await menu.waitFor();
      for (const label of ["Products", "Routines", "Circles", "Journey", "Other Users"]) {
        const row = menu.getByRole("button", { name: label });
        assert.equal(await row.isVisible(), true, `${label} should be visible at ${viewport.width}`);
        const box = await row.boundingBox();
        assert.ok(visible(box, viewport.keyboard), `${label} should sit above the keyboard`);
        assert.ok((box?.height || 0) >= 44, `${label} should be at least 44px tall`);
      }

      const sentence = await editor.innerText();
      assert.match(sentence, /My skin feels tight after cleansing/);
      const editorBox = await editor.boundingBox();
      const scrollBox = await page.locator("[data-compose-scroll='true']").boundingBox();
      assert.ok(editorBox && scrollBox, "typed sentence stays visible");
      const shown = Math.min(editorBox.y + editorBox.height, scrollBox.y + scrollBox.height) - Math.max(editorBox.y, scrollBox.y);
      assert.ok(shown >= 24, "typed sentence stays visible");
      assert.ok(scrollBox.y + scrollBox.height <= viewport.keyboard + 1, "text area stays above the keyboard");

      const toolbar = page.locator("[data-compose-toolbar='true']");
      const toolbarBox = await toolbar.boundingBox();
      assert.ok(visible(toolbarBox, viewport.keyboard), "toolbar stays above the keyboard");
      const menuBox = await menu.boundingBox();
      assert.ok(menuBox && toolbarBox && menuBox.y + menuBox.height <= toolbarBox.y + 1, "menu sits above the toolbar");

      await page.getByText("Everyone", { exact: true }).click();
      assert.equal(await menu.count(), 0);

      await page.locator("[data-tag-toggle='true']").click();
      await menu.waitFor();
      await page.locator("[data-tag-toggle='true']").click();
      assert.equal(await menu.count(), 0);

      await editor.click();
      await page.keyboard.type(" @");
      await menu.waitFor();
      await page.keyboard.press("Backspace");
      await page.waitForTimeout(150);
      assert.equal(await menu.count(), 0);

      await editor.click();
      await page.keyboard.type("@");
      await menu.waitFor();
      await menu.getByRole("button", { name: "Products" }).click();
      await page.getByPlaceholder("Search products").waitFor();
      assert.equal(await menu.count(), 0);

      await context.close();
    }
  } finally {
    await browser.close();
    server?.kill("SIGTERM");
  }
});
