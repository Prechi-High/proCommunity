#!/usr/bin/env node
/**
 * Idempotent QA catalog for Ask a Question and Share Experience attachments.
 * Uses only synthetic QA names. Does not print passwords or customer data.
 *
 * The signed-in QA client can maintain its own routine and journey.
 * Other users' private routines, the hidden circle, extra catalog products,
 * and public avatars were applied once with privileged SQL and are listed
 * below so the attachment tests can be repeated.
 *
 * Usage:
 *   QA_TEST_PASSWORD=... node scripts/seed-qa-attachments.mjs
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

export const QA_ATTACHMENT_FIXTURES = {
  qaUserId: "75d93b6a-7849-455e-b2d8-1523d9d8b60e",
  products: {
    caroWhite: "2075657d-9384-49b5-8629-cae309081e0a",
    cleanser: "d13618ff-ce47-48df-9f08-fd543745ee25",
    passionPowder: "6a3084da-9686-476c-951d-9ebc24ce93e3",
    passionTalcum: "05469d34-f3b5-49e1-b674-9d0df0f9377e",
    calmToner: "6323c848-96e6-441d-bea3-59c2e56d5c43",
    nightBalm: "0b619f24-be77-468f-8138-fe21b565bd09",
    noImageSerum: "144dc422-acd1-413d-87ad-e9bc675bd4ed",
  },
  routines: {
    followed: "4c75bb31-81b4-4f7d-b1c4-acf68975a4aa",
    unfollowedPublic: "1a95c052-1ff4-4aae-b260-a8899062bc99",
    privateOtherUser: "c6d023e5-4b2a-49d8-a428-8286c365875d",
  },
  journeys: {
    published: "2274485d-a2dc-4f2d-ad16-3023aafd1b1f",
    unpublished: "8c9f0f43-6add-42d4-9d1f-e492247cea0e",
  },
  circles: {
    visible: "2d038919-d282-4602-9d43-f1c8fe6dee1d",
    hidden: "3796210e-c91f-426e-8ff6-43547db6400a",
  },
  users: {
    withAvatar: "3ee8ccce-4ab8-480e-ac83-0dc5e11dfb26",
    withoutAvatar: "895fb95e-dbde-4428-8e1a-eee48c37f74c",
  },
};

const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: session, error: signInError } = await client.auth.signInWithPassword({ email, password });
if (signInError || !session.user) {
  console.error("QA sign-in failed.");
  process.exit(1);
}

const userId = session.user.id;
const routine = await client
  .from("routines")
  .select("id, visibility")
  .eq("id", QA_ATTACHMENT_FIXTURES.routines.followed)
  .maybeSingle();
if (routine.error) {
  console.error(routine.error.message);
  process.exit(1);
}
if (!routine.data) {
  console.error("QA Barrier Routine is missing. Re-run the privileged attachment seed.");
  process.exit(1);
}
if (routine.data.visibility === "private") {
  const restored = await client
    .from("routines")
    .update({ visibility: "public" })
    .eq("id", QA_ATTACHMENT_FIXTURES.routines.followed)
    .eq("user_id", userId);
  if (restored.error) {
    console.error(restored.error.message);
    process.exit(1);
  }
}

const journey = await client
  .from("journeys")
  .select("id, visibility, target_type, target_value, legacy_image")
  .eq("id", QA_ATTACHMENT_FIXTURES.journeys.published)
  .maybeSingle();
if (journey.error || !journey.data) {
  console.error(journey.error?.message || "QA Published Journey is missing.");
  process.exit(1);
}

const search = await client.rpc("search_community_tag_targets", {
  p_type: "product",
  p_query: "carowhite",
  p_post_text: "",
});
if (search.error) {
  console.error(search.error.message);
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      qaUserId: userId,
      skinTypeExpected: "combination",
      caroWhiteHits: Array.isArray(search.data) ? search.data.length : 0,
      fixtures: QA_ATTACHMENT_FIXTURES,
    },
    null,
    2,
  ),
);
