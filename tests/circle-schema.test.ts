import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationsDir = path.resolve(process.cwd(), "supabase/migrations");

test("circles core migration defines blueprint tables and storage bucket", () => {
  const sql = fs.readFileSync(
    path.join(migrationsDir, "20251223120000_circles_core_schema.sql"),
    "utf8",
  );
  for (const table of [
    "circles",
    "circle_members",
    "circle_settings",
    "circle_activities",
    "circle_activity_members",
    "circle_content",
    "circle_content_media",
    "circle_checkins",
    "circle_featured_activities",
    "circle_reports",
    "circle_notifications",
  ]) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS public.${table}`), table);
  }
  assert.match(sql, /circle_activities[\s\S]*journey_id uuid REFERENCES public\.journeys/);
  assert.match(sql, /circle_activities[\s\S]*routine_id uuid REFERENCES public\.routines/);
  assert.match(sql, /circle_activities[\s\S]*product_id uuid REFERENCES public\.products/);
  assert.match(sql, /INSERT INTO storage\.buckets[\s\S]*'circle-media'/);
});

test("circles RLS migration enables RLS and exposes RPCs from blueprint §8", () => {
  const sql = fs.readFileSync(
    path.join(migrationsDir, "20251223120100_circles_rls_rpcs.sql"),
    "utf8",
  );
  assert.match(sql, /ALTER TABLE public\.circles ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.create_circle\(/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.publish_circle_content\(/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.check_in_activity\(/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.expire_circle_stories\(/);
  assert.match(sql, /SECURITY DEFINER[\s\S]*auth\.uid\(\)/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.create_circle TO authenticated/);
});

test("anon can discover public circles", () => {
  const sql = fs.readFileSync(
    path.join(migrationsDir, "20251223160000_circles_anon_public_discover.sql"),
    "utf8",
  );
  assert.match(sql, /circles_anon_public_discover[\s\S]*TO anon/);
  assert.match(sql, /visibility = 'public'/);
  assert.match(sql, /GRANT SELECT ON public\.circles TO anon/);
});

test("circle edge functions exist for cron paths", () => {
  const fnRoot = path.resolve(process.cwd(), "supabase/functions");
  assert.ok(fs.existsSync(path.join(fnRoot, "circle-story-expiry/index.ts")));
  assert.ok(fs.existsSync(path.join(fnRoot, "circle-notifications/index.ts")));
  assert.ok(fs.existsSync(path.join(fnRoot, "circle-media-cleanup/index.ts")));
});

test("circleService exposes stable client contract methods", () => {
  const src = fs.readFileSync(path.resolve(process.cwd(), "src/services/circleService.ts"), "utf8");
  for (const fn of [
    "listDiscoverCircles",
    "listMyPendingMembershipCircleIds",
    "getCircle",
    "createCircle",
    "joinCircle",
    "createCircleActivity",
    "joinCircleActivity",
    "checkInActivity",
    "publishCircleContent",
    "listCircleStories",
    "listCircleMoments",
    "getCircleHistory",
    "getCircleShowcase",
  ]) {
    assert.match(src, new RegExp(`export async function ${fn}`), fn);
  }
});