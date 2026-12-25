#!/usr/bin/env node
/**
 * Seed tag-search data for Ask a Question QA.
 *
 * Routine search only returns the signed-in user's non-private routines.
 * Journey search only returns journeys with visibility = 'public'.
 * The QA account had none of either, so those searches were empty.
 *
 * Usage:
 *   QA_TEST_PASSWORD=... node scripts/seed-qa-ask-tags.mjs
 *
 * The script signs in as qa-runner-01 and inserts one public routine and one
 * public journey when they are missing. It does not print the password.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.VITE_SUPABASE_URL || "https://aqdptcuwpneuyzjavjak.supabase.co";
const anonKey =
  process.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZHB0Y3V3cG5ldXl6amF2amFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NjQzNjYsImV4cCI6MjEwNTA0MDM2Nn0.jbIzvkqQ7qnYhH45uvIwDI97-tjdHsPY4S-0yv9XBXg";
const email = process.env.QA_TEST_EMAIL || "qa-runner-01@unmaskers.live";
const password = process.env.QA_TEST_PASSWORD || process.env.MEMBER_PASS || "";
if (!password) {
  console.error("QA_TEST_PASSWORD must be set.");
  process.exit(1);
}

const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: session, error: signInError } = await client.auth.signInWithPassword({ email, password });
if (signInError || !session.user) {
  console.error("QA sign-in failed.");
  process.exit(1);
}

const userId = session.user.id;
const routines = await client.from("routines").select("id").eq("user_id", userId).eq("name", "QA Barrier Routine");
if (routines.error) {
  console.error(routines.error.message);
  process.exit(1);
}
if (!routines.data?.length) {
  const inserted = await client.from("routines").insert({
    user_id: userId,
    name: "QA Barrier Routine",
    status: "active",
    visibility: "public",
    routine_type: "ongoing",
    goal_type: "personal",
  });
  if (inserted.error) {
    console.error(inserted.error.message);
    process.exit(1);
  }
}

const journeys = await client.from("journeys").select("id").eq("user_id", userId).eq("title", "QA Published Journey");
if (journeys.error) {
  console.error(journeys.error.message);
  process.exit(1);
}
if (!journeys.data?.length) {
  const inserted = await client.from("journeys").insert({
    user_id: userId,
    title: "QA Published Journey",
    status: "active",
    visibility: "public",
    target_type: "none",
  });
  if (inserted.error) {
    console.error(inserted.error.message);
    process.exit(1);
  }
}

console.log("QA routine and published journey are present.");
