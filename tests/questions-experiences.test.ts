import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  answerCountsTowardTotal,
  detectMedicalClaims,
  paginateFeed,
  productHandle,
  publicPostProjection,
  resolveUnavailable,
  formatComposeCount,
  insertTagTokens,
  keepConfirmedSearchHits,
  removeTagToken,
  searchByName,
  tagDisplayLabel,
  validatePostWrite,
  validateStatusTransition,
  clampComposeChange,
  composeBodyForSave,
  sharedSkinChip,
  formatPostTimeAgo,
  feedSkinMetaLabel,
  filterCommunityPostsForHomeTab,
  PRODUCT_TAG_LIMIT_MESSAGE,
  POST_BODY_LIMIT_MESSAGE,
  POST_BODY_MAX,
} from "../src/services/communityPostRules.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const ctx = {
  followedRoutineIds: ["routine_1"],
  privateRoutineIds: ["routine_private"],
};

test("Tagging a routine the user does not follow is rejected", () => {
  const result = validatePostWrite({
    body: "Has anyone tried this with my routine?",
    tags: [{ type: "routine", targetId: "routine_unfollowed" }],
    context: ctx,
  });
  assert.equal(result.ok, false);
  if (result.ok === false) assert.match(result.error, /Routine ownership validation failed/);
});

test("Tagging a private routine is rejected and shows Unavailable if private later", () => {
  const result = validatePostWrite({
    body: "Question about routine steps.",
    tags: [{ type: "routine", targetId: "routine_private" }],
    context: { followedRoutineIds: ["routine_private"], privateRoutineIds: ["routine_private"] },
  });
  assert.equal(result.ok, false);
  if (result.ok === false) assert.match(result.error, /Routine privacy validation failed/);
  assert.equal(tagDisplayLabel({ type: "routine", available: false }), "Unavailable");
  const sql = read("supabase/migrations/20251223220000_community_posts.sql");
  assert.match(sql, /Cannot attach a private routine/);
  assert.match(sql, /IF rec.visibility = 'private' THEN\s+RETURN false;/);
});

test("Skin type is absent from every public response when the author did not opt in", () => {
  const result = validatePostWrite({
    body: "Can anyone help with skin texture?",
    optInSkinType: false,
    skinType: "Oily",
    context: ctx,
  });
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.skinTypeSnapshot, null);
  const projected = publicPostProjection({
    body: "Can anyone help with skin texture?",
    shareSkinType: false,
    skinTypeSnapshot: "Oily",
  });
  assert.equal(projected.skinTypeSnapshot, null);
  const sql = read("supabase/migrations/20251227020000_show_shared_skin_type_logged_out.sql");
  assert.match(sql, /IF post.share_skin_type THEN/);
  assert.doesNotMatch(sql, /share_skin_type AND auth.uid\(\) IS NOT NULL/);
  assert.match(sql, /'shareSkinType', post.share_skin_type/);
  assert.match(sql, /community_post_skin_snapshots/);
  const shared = publicPostProjection({
    body: "Can anyone help with skin texture?",
    shareSkinType: true,
    skinTypeSnapshot: "Oily",
  });
  assert.equal(shared.skinTypeSnapshot, "Oily");
});

test("More than 5 products is rejected", () => {
  const result = validatePostWrite({
    body: "Comparing lots of items here.",
    tags: [1, 2, 3, 4, 5, 6].map((n) => ({ type: "product" as const, targetId: `p${n}` })),
    context: ctx,
  });
  assert.equal(result.ok, false);
  if (result.ok === false) assert.match(result.error, /5 products/);
});

test("A post with a medical claim goes to under_review and is not publicly visible", () => {
  assert.equal(detectMedicalClaims("this cures eczema"), true);
  assert.equal(detectMedicalClaims("Will this prescription strength cream cure my chronic eczema?"), true);
  const sql = read("supabase/migrations/20251223220000_community_posts.sql");
  assert.match(sql, /under_review/);
  assert.match(sql, /status = 'published'/);
});

test("Deleted, hidden, or private items show Unavailable while feed and post still load", () => {
  assert.equal(resolveUnavailable({ deleted: true }), true);
  assert.equal(resolveUnavailable({ private: true }), true);
  assert.equal(resolveUnavailable(null), true);
  assert.equal(tagDisplayLabel({ type: "product", available: false, name: "Caro White" }), "Unavailable");
  const feedSql = read("supabase/migrations/20251223220000_community_posts.sql");
  assert.match(feedSql, /fetch_community_feed/);
  assert.match(feedSql, /'available', false, 'label', 'Unavailable'/);
});

test("Editing a published post keeps its tags consistent", () => {
  const first = validatePostWrite({
    body: "Great serum after two weeks of daily use.",
    tags: [{ type: "product", targetId: "prod_1" }],
    context: ctx,
  });
  const edited = validatePostWrite({
    body: "Updated: Great serum after three weeks.",
    tags: [{ type: "product", targetId: prodSafe() }],
    context: ctx,
  });
  assert.equal(first.ok, true);
  assert.equal(edited.ok, true);
  const sql = read("supabase/migrations/20251223220000_community_posts.sql");
  assert.match(sql, /DELETE FROM public.community_post_tags WHERE post_id = post.id/);
  const fixSql = read("supabase/migrations/20251224010000_save_community_post_tag_type_qualify.sql");
  assert.match(fixSql, /DELETE FROM public\.community_post_tags AS cpt/);
  assert.match(fixSql, /cpt\.tag_type/);
  assert.match(fixSql, /v_tag_type text/);
  const qualifiedSql = read("supabase/migrations/20251225080000_save_community_post_qualify_columns.sql");
  assert.match(qualifiedSql, /DELETE FROM public\.community_post_tags AS cpt/);
  assert.match(qualifiedSql, /cpt\.tag_type <> 'skin_type'/);
  assert.match(qualifiedSql, /v_tag_type text/);
  assert.doesNotMatch(qualifiedSql, /#variable_conflict/);
  assert.match(qualifiedSql, /IF EXISTS \(/);
});

function prodSafe() {
  return "prod_1";
}

test("Search returns matching results and the empty state appears when nothing matches", () => {
  const catalog = [{ name: "Caro White Cream" }, { name: "Vitamin C Serum" }];
  assert.equal(searchByName(catalog, "caro").length, 1);
  assert.equal(searchByName(catalog, "nonexistent").length, 0);
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  const rules = read("src/services/communityPostRules.ts");
  assert.match(compose, /No matches. Try a different name./);
  assert.match(compose, /SEARCH_PLACEHOLDERS/);
  assert.match(rules, /Search products/);
  assert.match(rules, /Search routines/);
  assert.match(rules, /Search circles/);
  assert.match(rules, /Search journeys/);
  assert.match(rules, /Search users/);
});

test("Invalid status transitions are rejected", () => {
  assert.equal(validateStatusTransition("draft", "published"), true);
  assert.equal(validateStatusTransition("draft", "hidden"), false);
  assert.equal(validateStatusTransition("removed", "published"), false);
  assert.equal(validateStatusTransition("published", "under_review"), false);
  const sql = read("supabase/migrations/20251223220000_community_posts.sql");
  assert.match(sql, /Invalid status transition/);
});

test("Home feed tabs, pills, and post time labels stay wired", () => {
  const now = Date.parse("2025-06-01T12:00:00.000Z");
  assert.equal(formatPostTimeAgo("2025-06-01T11:30:00.000Z", now), "30m");
  assert.equal(formatPostTimeAgo("2025-05-30T12:00:00.000Z", now), "2d");
  assert.equal(feedSkinMetaLabel("question", "combination"), "Combination Skin");
  assert.equal(feedSkinMetaLabel("experience", "oily"), "Oily (Shared)");
  const posts = [
    { id: "a", authorId: "u1", tags: [{ type: "product" }] },
    { id: "b", authorId: "u2", tags: [{ type: "circle" }] },
  ];
  assert.deepEqual(
    filterCommunityPostsForHomeTab(posts, "following", { u1: true }).map((p) => p.id),
    ["a"],
  );
  assert.deepEqual(
    filterCommunityPostsForHomeTab(posts, "circles", {}).map((p) => p.id),
    ["b"],
  );
  const home = read("src/pages/HomePage.tsx");
  assert.match(home, /For You/);
  assert.match(home, /Quick categories/);
  assert.match(home, /id === "contests"/);
  assert.match(home, /filterCommunityPostsForHomeTab/);
});

test("Feed pagination and the empty feed work", () => {
  assert.deepEqual(paginateFeed([], 1, 10), { items: [], hasMore: false });
  const many = Array.from({ length: 15 }, (_, i) => ({ id: `p_${i}` }));
  const page1 = paginateFeed(many, 1, 10);
  assert.equal(page1.items.length, 10);
  assert.equal(page1.hasMore, true);
  const home = read("src/pages/HomePage.tsx");
  assert.match(home, /Nothing here yet/);
  assert.match(home, /Load more/);
  assert.match(home, /communityFeedReady/);
  assert.match(home, /Loading posts/);
  const store = read("src/store/useUnmaskStore.ts");
  assert.match(store, /communityFeedReady: true/);
  assert.match(store, /communityFeedReady: false/);
  const app = read("src/App.tsx");
  assert.match(app, /refreshCommunityFeed\(1\)/);
});

test("Tags render bold, in the accent color, with a thumbnail, and each has a matching card or chip", () => {
  const visuals = read("src/components/posts/TagVisuals.tsx");
  assert.match(visuals, /font-semibold/);
  assert.match(visuals, /#7D1A24/);
  assert.match(visuals, /data-tag-thumb/);
  assert.match(visuals, /min-h-\[44px\]/);
  assert.match(visuals, /tagDisplayLabel/);
  assert.equal(tagDisplayLabel({ type: "routine", available: true }), "@myroutines");
  assert.equal(tagDisplayLabel({ type: "journey", available: true }), "@myjourneys");
  assert.equal(productHandle("Caro White Cream"), "@carowhite");
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  assert.doesNotMatch(compose, /PostTagStack/);
  assert.match(compose, /What's happening\?/);
  assert.match(compose, /Document how a product behaves over time./);
  assert.match(compose, /Everyone can reply./);
});

test("Selected tags insert at the caret and can be removed", () => {
  const inserted = insertTagTokens("Trying this @", 13, 0, 1);
  assert.equal(inserted.body, "Trying this {{tag:0}}");
  assert.equal(removeTagToken("Trying this {{tag:0}} today {{tag:1}}", 0), "Trying this  today {{tag:0}}");
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  const editor = read("src/components/posts/ComposeBodyEditor.tsx");
  assert.match(compose, /ComposeBodyEditor/);
  assert.match(compose, /tag\.name \|\| tagDisplayLabel\(tag\)/);
  assert.doesNotMatch(compose, /PostTagStack/);
  assert.doesNotMatch(compose, /Days used/);
  assert.match(editor, /data-tag-thumb/);
  assert.match(editor, /aria-hidden="true"/);
  assert.match(editor, /display:none/);
});

test("A tag with no image shows the placeholder square", () => {
  const visuals = read("src/components/posts/TagVisuals.tsx");
  assert.match(visuals, /placeholder/);
  assert.match(visuals, /rounded-\[6px\]/);
  assert.match(visuals, /TAG_THUMB_PX/);
});

test("Author answers do not count toward the answer total", () => {
  assert.equal(answerCountsTowardTotal("author", "author"), false);
  assert.equal(answerCountsTowardTotal("other", "author"), true);
});

test("Mobile keyboard keeps the tag menu inside the visible viewport", () => {
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  const html = read("index.html");
  assert.match(compose, /visualViewport/);
  assert.match(compose, /viewport\.height/);
  assert.match(compose, /tagMenuOpen \? \(/);
  assert.match(html, /interactive-widget=resizes-content/);
});

test("Compose screen matches the X-style entry requirements", () => {
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  assert.match(compose, /Drafts/);
  assert.match(compose, />\s*Post\s*</);
  assert.match(compose, /Everyone/);
  assert.match(compose, /AtSign/);
  assert.doesNotMatch(compose, /HERO HEADER/);
  assert.match(compose, /Done \(\{selectedIds.length\}\)/);
  assert.match(compose, /You can tag up to 5 products|PRODUCT_TAG_LIMIT_MESSAGE/);
  assert.match(compose, /composeBodyForSave/);
  assert.match(compose, /usageDuration/);
  assert.match(compose, /initialPostId/);
});

test("Pasting text over the limit keeps the first 1,000 characters and shows the message", () => {
  const pasted = "a".repeat(1200);
  const result = clampComposeChange("", pasted, [], "paste");
  assert.equal(POST_BODY_MAX, 1000);
  assert.equal(result.limited, true);
  assert.equal(result.body.length, 1000);
  assert.equal(result.body, "a".repeat(1000));
  assert.notEqual(result.body, "");
  const typed = clampComposeChange("a".repeat(1000), "a".repeat(1001), [], "input");
  assert.equal(typed.body, "a".repeat(1000));
  assert.equal(typed.limited, true);
  assert.equal(POST_BODY_LIMIT_MESSAGE, "Posts can be up to 1,000 characters.");
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  assert.match(compose, /1,000/);
  assert.match(compose, /POST_BODY_LIMIT_MESSAGE/);
  assert.match(compose, /POST_BODY_MIN_HINT/);
  const sql = read("supabase/migrations/20251225083000_community_post_body_limit_1000.sql");
  assert.match(sql, /char_length\(v_plain\) > 1000/);
  assert.match(sql, /community_posts_body_plain_len_check/);
});

test("Product search matches the generated handle and the sixth product is blocked with the tag limit copy", () => {
  assert.equal(productHandle("Caro White Lightening Beauty Cream 500ml"), "@carowhite");
  assert.equal(PRODUCT_TAG_LIMIT_MESSAGE, "You can tag up to 5 products.");
  const result = validatePostWrite({
    body: "Comparing lots of items here.",
    tags: [1, 2, 3, 4, 5, 6].map((n) => ({ type: "product" as const, targetId: `p${n}` })),
    context: ctx,
  });
  assert.equal(result.ok, false);
  if (result.ok === false) assert.equal(result.error, "You can tag up to 5 products.");
  const sql = read("supabase/migrations/20251225093000_attachment_search_and_labels.sql");
  assert.match(sql, /community_product_handle\(p\.canonical_name\)/);
  assert.match(sql, /You can tag up to 5 products/);
  assert.match(sql, /'rejected', 'merged'/);
  assert.match(sql, /WHEN sec\.section_type = 'night' THEN 'Evening'/);
});

test("Skin type share chip and saved body keep the inline tag without sending a skin tag row", () => {
  assert.equal(sharedSkinChip("combination"), "Combination (Shared)");
  const body = composeBodyForSave("Using this {{tag:0}} {{tag:1}}", [{ type: "product" }, { type: "skin_type" }], true);
  assert.equal(body, "Using this {{tag:0}} {{tag:1}}");
  const hidden = composeBodyForSave("Using this {{tag:0}} {{tag:1}}", [{ type: "product" }, { type: "skin_type" }], false);
  assert.equal(hidden, "Using this {{tag:0}}");
  const views = read("src/components/posts/TagVisuals.tsx");
  assert.match(views, /sharedSkinChip/);
  const feed = read("src/components/posts/CommunityPostViews.tsx");
  assert.match(feed, /PostTagStack/);
  assert.match(views, /stopPropagation/);
  assert.match(feed, /initialPostId=\{post\.id\}/);
  const productView = read("src/components/views/ContextViews.tsx");
  assert.match(productView, /getProductById\(id\)/);
});

test("Owners can publish a routine so it can be attached to a question", () => {
  const detail = read("src/components/routine/RoutineDetail.tsx");
  assert.match(detail, /setRoutineVisibility/);
  assert.match(detail, /Private routines stay off questions and experiences/);
  const service = read("src/services/routineLifecycleService.ts");
  assert.match(service, /export async function setRoutineVisibility/);
  assert.match(service, /\.eq\("user_id", userId\)/);
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  assert.match(compose, /Private routines stay hidden until you set them to Public/);
  const answers = read("src/components/posts/CommunityPostViews.tsx");
  assert.match(answers, /type="submit"/);
  assert.match(answers, />\s*Send\s*</);
});

test("Confirming a later product search keeps products selected before the query changed", () => {
  const kept = keepConfirmedSearchHits(
    ["carowhite", "qaimage"],
    [{ id: "qaimage", name: "QA Image Cream", subtitle: "@qaimage" }],
    [{ targetId: "carowhite", name: "Caro White", handle: "@carowhite" }],
  );
  assert.deepEqual(
    kept.map((row) => row.id),
    ["carowhite", "qaimage"],
  );
  const beforeDone = keepConfirmedSearchHits(
    ["carowhite", "qaimage"],
    [
      { id: "qaimage", name: "QA Image Cream", subtitle: "@qaimage" },
      { id: "carowhite", name: "Caro White", subtitle: "@carowhite" },
    ],
    [],
  );
  assert.deepEqual(
    beforeDone.map((row) => row.id),
    ["carowhite", "qaimage"],
  );
  const compose = read("src/components/sheets/AskAndExperienceFlow.tsx");
  assert.match(compose, /keepConfirmedSearchHits/);
  assert.match(compose, /selectedHitsRef/);
  assert.match(compose, /Asking a Question/);
  assert.match(compose, /Share skin type/);
  assert.match(compose, /Save draft/);
  assert.match(compose, /persist\(false\)/);
  assert.match(compose, /formatComposeCount\(visibleCount\)/);
  assert.match(compose, /under_review/);
  assert.equal(formatComposeCount(1000), "1,000");
});

test("Logged-out readers cannot open under_review posts, and experiences reject answers", () => {
  const sql = read("supabase/migrations/20251227010000_community_post_review_privacy.sql");
  assert.match(sql, /coalesce\(/);
  assert.match(sql, /status = 'under_review'/);
  assert.match(sql, /Experiences use reactions, not answers/);
  const views = read("src/components/posts/CommunityPostViews.tsx");
  assert.match(views, /post\.type === "question"/);
  assert.match(views, /Add an answer/);
  const editor = read("src/components/posts/ComposeBodyEditor.tsx");
  assert.match(editor, /aria-label=\{placeholder\}/);
});

test("Migration enables RLS on every community post table", () => {
  const sql = read("supabase/migrations/20251223220000_community_posts.sql");
  for (const table of [
    "community_posts",
    "community_post_tags",
    "community_post_skin_snapshots",
    "community_post_answers",
    "community_post_reactions",
    "community_post_events",
  ]) {
    assert.match(sql, new RegExp(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`));
  }
});
