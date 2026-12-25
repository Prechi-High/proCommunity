import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(path: string) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

loadEnvFile(resolve(".env.local"));
loadEnvFile(resolve(".env"));

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "https://aqdptcuwpneuyzjavjak.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZHB0Y3V3cG5ldXl6amF2amFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NjQzNjYsImV4cCI6MjEwNTA0MDM2Nn0.jbIzvkqQ7qnYhH45uvIwDI97-tjdHsPY4S-0yv9XBXg";
const QA_EMAIL = process.env.QA_TEST_EMAIL || "qa-runner-01@unmaskers.live";
const QA_PASSWORD = process.env.QA_TEST_PASSWORD || process.env.MEMBER_PASS || "";
const PRODUCT_ID = "d13618ff-ce47-48df-9f08-fd543745ee25";

async function signedInClient() {
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  if (!QA_PASSWORD) throw new Error("QA_TEST_PASSWORD is required for save_community_post tests");
  const { error } = await client.auth.signInWithPassword({ email: QA_EMAIL, password: QA_PASSWORD });
  if (error) throw new Error(`QA sign-in failed: ${error.message}`);
  return client;
}

async function savePost(
  client: ReturnType<typeof createClient>,
  body: string,
  tags: Array<{ type: string; target_id: string }>,
) {
  const { data, error } = await client.rpc("save_community_post", {
    p_post_id: null,
    p_type: "question",
    p_body: body,
    p_tags: tags,
    p_share_skin_type: false,
    p_publish: true,
  });
  if (error) throw new Error(error.message);
  return data as { id: string; status: string; tags?: Array<{ type: string; targetId: string }> };
}

test("save_community_post with no tags writes the post and a publish event", async () => {
  const client = await signedInClient();
  const body = `QA rpc no tags ${Date.now()} skin feels tight after cleansing.`;
  const saved = await savePost(client, body, []);
  assert.equal(saved.status, "published");

  const posts = await client.from("community_posts").select("id, body, status").eq("id", saved.id);
  assert.equal(posts.error, null);
  assert.equal(posts.data?.length, 1);
  assert.equal(posts.data?.[0]?.body, body);

  const tags = await client.from("community_post_tags").select("tag_type, target_id").eq("post_id", saved.id);
  assert.equal(tags.error, null);
  assert.deepEqual(tags.data ?? [], []);

  const events = await client
    .from("community_post_events")
    .select("event_type")
    .eq("post_id", saved.id);
  assert.equal(events.error, null);
  const types = (events.data ?? []).map((row) => row.event_type).sort();
  assert.ok(types.includes("post_created"));
  assert.ok(types.includes("post_published"));
  assert.equal(types.includes("tag_attached"), false);
});

test("save_community_post rejects a body over 1,000 characters", async () => {
  const client = await signedInClient();
  const body = `QA rpc too long ${"x".repeat(1001)}`;
  await assert.rejects(
    () => savePost(client, body, []),
    (err: unknown) => err instanceof Error && /1,000 characters|1000 characters/.test(err.message),
  );
  const posts = await client.from("community_posts").select("id").eq("body", body);
  assert.equal(posts.error, null);
  assert.equal(posts.data?.length ?? 0, 0);
});

test("product search finds carowhite by handle, and hidden attachments are rejected", async () => {
  const client = await signedInClient();
  const search = await client.rpc("search_community_tag_targets", {
    p_type: "product",
    p_query: "carowhite",
    p_post_text: "",
  });
  assert.equal(search.error, null);
  const hits = (search.data ?? []) as Array<{ name?: string; handle?: string; thumbnailUrl?: string | null }>;
  assert.ok(hits.some((hit) => hit.handle === "@carowhite" && /Caro White/i.test(hit.name || "")));

  const routines = await client.rpc("search_community_tag_targets", {
    p_type: "routine",
    p_query: "",
    p_post_text: "",
  });
  assert.equal(routines.error, null);
  const routineHits = (routines.data ?? []) as Array<{ id?: string; name?: string }>;
  assert.equal(routineHits.some((hit) => hit.id === "1a95c052-1ff4-4aae-b260-a8899062bc99"), false);
  assert.equal(routineHits.some((hit) => hit.id === "c6d023e5-4b2a-49d8-a428-8286c365875d"), false);

  await assert.rejects(
    () => savePost(client, `QA reject private routine ${Date.now()} cannot attach this.`, [
      { type: "routine", target_id: "c6d023e5-4b2a-49d8-a428-8286c365875d" },
    ]),
    (err: unknown) => err instanceof Error && /private routine|follow or saved/i.test(err.message),
  );
  await assert.rejects(
    () => savePost(client, `QA reject unfollowed routine ${Date.now()} cannot attach this.`, [
      { type: "routine", target_id: "1a95c052-1ff4-4aae-b260-a8899062bc99" },
    ]),
    (err: unknown) => err instanceof Error && /follow or saved/i.test(err.message),
  );
  await assert.rejects(
    () => savePost(client, `QA reject unpublished journey ${Date.now()} cannot attach this.`, [
      { type: "journey", target_id: "8c9f0f43-6add-42d4-9d1f-e492247cea0e" },
    ]),
    (err: unknown) => err instanceof Error && /published journeys/i.test(err.message),
  );
  await assert.rejects(
    () => savePost(client, `QA reject hidden circle ${Date.now()} cannot attach this.`, [
      { type: "circle", target_id: "3796210e-c91f-426e-8ff6-43547db6400a" },
    ]),
    (err: unknown) => err instanceof Error && /not visible/i.test(err.message),
  );
});

test("save_community_post with one product tag writes the post, the tag, and events", async () => {
  const client = await signedInClient();
  const body = `QA rpc product tag ${Date.now()} this cleanser feels gentle.`;
  const saved = await savePost(client, body, [{ type: "product", target_id: PRODUCT_ID }]);
  assert.equal(saved.status, "published");

  const posts = await client.from("community_posts").select("id, body").eq("id", saved.id);
  assert.equal(posts.error, null);
  assert.equal(posts.data?.length, 1);

  const tags = await client.from("community_post_tags").select("tag_type, target_id").eq("post_id", saved.id);
  assert.equal(tags.error, null);
  assert.equal(tags.data?.length, 1);
  assert.equal(tags.data?.[0]?.tag_type, "product");
  assert.equal(tags.data?.[0]?.target_id, PRODUCT_ID);

  const events = await client
    .from("community_post_events")
    .select("event_type, payload")
    .eq("post_id", saved.id);
  assert.equal(events.error, null);
  const types = (events.data ?? []).map((row) => row.event_type);
  assert.ok(types.includes("post_created"));
  assert.ok(types.includes("tag_attached"));
  assert.ok(types.includes("post_published"));
});
