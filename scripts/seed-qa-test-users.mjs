#!/usr/bin/env node
/**
 * Seed QA runners qa-runner-{01..N}@unmaskers.live
 * Requires QA_TEST_PASSWORD in env (or .env.local).
 *
 * Preferred: SUPABASE_SERVICE_ROLE_KEY → auth.admin.createUser(email_confirm).
 * Fallback: anon signUp + rate-limit spacing + SQL confirm (run confirm pass via this script).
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
const anonKey =
  process.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZHB0Y3V3cG5ldXl6amF2amFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NjQzNjYsImV4cCI6MjEwNTA0MDM2Nn0.jbIzvkqQ7qnYhH45uvIwDI97-tjdHsPY4S-0yv9XBXg";
const password = process.env.QA_TEST_PASSWORD;

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const confirmOnly = args.includes("--confirm-sql-only");
const countArg = args.find((a) => a.startsWith("--count="));
const count = countArg ? Math.min(50, Math.max(1, Number(countArg.split("=")[1]))) : 20;
const signupDelayMs = Number(process.env.QA_SIGNUP_DELAY_MS || "42000");

const NIGERIA_STATES = ["Lagos", "Abuja", "Rivers", "Oyo", "Kano"];

export function qaEmail(i) {
  const n = String(i).padStart(2, "0");
  return `qa-runner-${n}@unmaskers.live`;
}

async function upsertProfiles(admin, userId, index) {
  const n = String(index).padStart(2, "0");
  const fullName = `QA Runner ${n}`;
  const handle = `qa_runner_${n}`;
  const region = NIGERIA_STATES[(index - 1) % NIGERIA_STATES.length];
  const profilePatch = {
    id: userId,
    display_name: fullName,
    country: "Nigeria",
    region,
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
}

async function ensureUserAdmin(admin, index) {
  const email = qaEmail(index);
  const n = String(index).padStart(2, "0");
  if (dryRun) {
    console.log(`[dry-run] would create ${email}`);
    return { email, created: false };
  }
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: `QA Runner ${n}`,
      handle: `qa_runner_${n}`,
      country: "Nigeria",
      state: NIGERIA_STATES[(index - 1) % NIGERIA_STATES.length],
      skin_type: "combination",
      skin_concerns: ["Barrier health", "Just exploring"],
      onboarding_completed: true,
    },
  });
  let userId = created?.user?.id;
  if (createErr) {
    if (!(createErr.message || "").toLowerCase().includes("already")) throw createErr;
    const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    userId = list?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
    if (!userId) throw createErr;
  }
  await upsertProfiles(admin, userId, index);
  console.log(`OK ${email}`);
  return { email, created: !createErr };
}

async function signUpAnon(index) {
  const email = qaEmail(index);
  const n = String(index).padStart(2, "0");
  if (dryRun) {
    console.log(`[dry-run] signUp ${email}`);
    return;
  }
  const sb = createClient(url, anonKey);
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: `QA Runner ${n}`,
        handle: `qa_runner_${n}`,
        country: "Nigeria",
        state: NIGERIA_STATES[(index - 1) % NIGERIA_STATES.length],
        skin_type: "combination",
        onboarding_completed: true,
      },
    },
  });
  if (error) {
    if ((error.message || "").toLowerCase().includes("already")) {
      console.log(`exists ${email}`);
      return;
    }
    if (error.status === 429) throw new Error(`Rate limited on ${email} — retry later`);
    throw error;
  }
  console.log(`signUp ${email} ${data.user?.id?.slice(0, 8) ?? ""}`);
}

export function buildConfirmSql(countN) {
  const emails = [];
  for (let i = 1; i <= countN; i += 1) emails.push(qaEmail(i));
  const inList = emails.map((e) => `'${e}'`).join(", ");
  return `UPDATE auth.users SET email_confirmed_at = COALESCE(email_confirmed_at, NOW()) WHERE email IN (${inList});

INSERT INTO public.profiles (id, display_name, country, region, skin_type, concerns, onboarding_completed, updated_at)
SELECT u.id, 'QA Runner ' || lpad(split_part(u.email, '-', 3), 2, '0'), 'Nigeria',
  (ARRAY['Lagos','Abuja','Rivers','Oyo','Kano'])[1 + (split_part(u.email, '-', 3)::int - 1) % 5],
  'combination', ARRAY['Barrier health','Just exploring']::text[], true, NOW()
FROM auth.users u WHERE u.email IN (${inList})
ON CONFLICT (id) DO UPDATE SET onboarding_completed = true, updated_at = NOW();

INSERT INTO public.unmask_public_profiles (user_id, display_name, handle, bio, avatar_url)
SELECT u.id, 'QA Runner ' || lpad(split_part(u.email, '-', 3), 2, '0'),
  'qa_runner_' || lpad(split_part(u.email, '-', 3), 2, '0'), 'QA test account', NULL
FROM auth.users u WHERE u.email IN (${inList})
ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name, handle = EXCLUDED.handle;`;
}

async function main() {
  if (!password || password.length < 8) {
    console.error("QA_TEST_PASSWORD must be set (min 8 chars)");
    process.exit(1);
  }
  if (confirmOnly) {
    console.log(buildConfirmSql(count));
    return;
  }

  console.log(`Seeding ${count} QA users on ${url}`);
  if (serviceKey) {
    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    for (let i = 1; i <= count; i += 1) await ensureUserAdmin(admin, i);
    console.log("Done (admin API).");
    return;
  }

  console.warn("No service role — anon signUp mode (slow). After run, apply SQL from --confirm-sql-only via Supabase MCP.");
  if (dryRun) {
    for (let i = 1; i <= count; i += 1) console.log(`[dry-run] would ensure ${qaEmail(i)}`);
  } else
  for (let i = 1; i <= count; i += 1) {
    const exists = await userExists(i);
    if (!exists) {
      await signUpAnon(i);
      if (i < count) await sleep(signupDelayMs);
    } else {
      console.log(`skip ${qaEmail(i)} (exists)`);
    }
  }
  console.log("\n--- confirm SQL (run in Supabase) ---\n");
  console.log(buildConfirmSql(count));
}

async function userExists(index) {
  const sb = createClient(url, anonKey);
  const { error } = await sb.auth.signInWithPassword({
    email: qaEmail(index),
    password,
  });
  if (!error) return true;
  return (
    error.message !== "Invalid login credentials" &&
    !error.message.includes("Email not confirmed")
  );
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});