#!/usr/bin/env node
/**
 * Seed ~20 QA test users with full onboarding profile shape.
 * Usage: node scripts/seed-qa-test-users.mjs [--count=20] [--dry-run]
 * Requires in .env.local (or .env): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, QA_TEST_PASSWORD
 */
import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

loadEnvFile(resolve(root, ".env.local"));
loadEnvFile(resolve(root, ".env"));

const url =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  "https://aqdptcuwpneuyzjavjak.supabase.co";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.QA_TEST_PASSWORD;

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const countArg = args.find((a) => a.startsWith("--count="));
const count = countArg ? Math.min(50, Math.max(1, Number(countArg.split("=")[1]))) : 20;

if (!serviceKey) {
  console.error("SUPABASE_SERVICE_ROLE_KEY is required in .env.local");
  process.exit(1);
}
if (!password || password.length < 8) {
  console.error("QA_TEST_PASSWORD must be set in .env.local (min 8 characters)");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const NIGERIA_STATES = ["Lagos", "Abuja", "Rivers", "Oyo", "Kano"];

async function ensureUser(index) {
  const n = String(index).padStart(2, "0");
  const email = `qa-runner-${n}@unmaskers.live`;
  const handle = `qa_runner_${n}`;
  const fullName = `QA Runner ${n}`;

  if (dryRun) {
    console.log(`[dry-run] would create ${email}`);
    return { email, created: false };
  }

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      handle,
      country: "Nigeria",
      state: NIGERIA_STATES[index % NIGERIA_STATES.length],
      skin_type: "combination",
      skin_concerns: ["Barrier health", "Just exploring"],
      onboarding_completed: true,
    },
  });

  let userId = created?.user?.id;

  if (createErr) {
    const msg = createErr.message || "";
    if (!msg.toLowerCase().includes("already")) {
      throw createErr;
    }
    const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const existing = list?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (!existing) throw createErr;
    userId = existing.id;
  }

  if (!userId) throw new Error(`No user id for ${email}`);

  const profilePatch = {
    id: userId,
    display_name: fullName,
    country: "Nigeria",
    region: NIGERIA_STATES[index % NIGERIA_STATES.length],
    skin_type: "combination",
    concerns: ["Barrier health", "Just exploring"],
    onboarding_completed: true,
    updated_at: new Date().toISOString(),
  };

  const publicPatch = {
    user_id: userId,
    display_name: fullName,
    handle,
    bio: "QA test account",
    avatar_url: null,
  };

  const [{ error: pErr }, { error: uErr }] = await Promise.all([
    admin.from("profiles").upsert(profilePatch, { onConflict: "id" }),
    admin.from("unmask_public_profiles").upsert(publicPatch, { onConflict: "user_id" }),
  ]);
  if (pErr) throw pErr;
  if (uErr) throw uErr;

  console.log(`OK ${email} (${userId.slice(0, 8)}…)`);
  return { email, created: !createErr };
}

async function main() {
  console.log(`Seeding ${count} QA users to ${url.replace(/https?:\/\//, "")}`);
  let created = 0;
  let updated = 0;
  for (let i = 1; i <= count; i += 1) {
    const res = await ensureUser(i);
    if (res.created) created += 1;
    else updated += 1;
  }
  console.log(`Done. created=${created} existing_updated=${updated}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});