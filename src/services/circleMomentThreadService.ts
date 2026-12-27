import { supabase } from "@/services/authClient";
import { getPublicProfiles } from "@/services/publicProfiles";
import { signedCircleMediaUrl } from "@/services/circleProgramService";

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

export type MomentAttachKind = "journey" | "routine" | "shelf" | "product" | "progress";

export type ShelfSnap = { id: string; name: string; brand: string; image: string };

export type RoutineOfferItem = {
  shelfItemId?: string | null;
  variantId?: string | null;
  name: string;
  brand?: string;
  image?: string;
  times: Array<"morning" | "night">;
};

export type RoutineOffer = {
  name: string;
  note: string | null;
  items: RoutineOfferItem[];
  forUser: string;
};

export type ThreadComment = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  likeCount: number;
  liked: boolean;
  parentId: string | null;
  body: string;
  createdAt: string;
  pinnedAt: string | null;
  attachKind: MomentAttachKind | null;
  circleJourneyId: string | null;
  routineId: string | null;
  productId: string | null;
  progressPhotoId: string | null;
  progressUrl: string | null;
  progressDay: number | null;
  previousProgressUrl: string | null;
  previousProgressDay: number | null;
  offer: RoutineOffer | null;
  offerStatus: "pending" | "accepted" | "declined" | null;
  journeyTitle: string | null;
  routineName: string | null;
  productName: string | null;
  shelf: ShelfSnap[];
};

export type MomentThread = {
  moment: {
    id: string;
    authorId: string;
    circleId: string | null;
    body: string | null;
    createdAt: string;
    pinnedAt: string | null;
    circleJourneyId: string | null;
    routineId: string | null;
    productId: string | null;
    journeyTitle: string | null;
    journeyDay: number | null;
    journeyDays: number | null;
    journeyParticipants: number;
    routineName: string | null;
    productName: string | null;
  };
  comments: ThreadComment[];
};

function asOffer(value: unknown): RoutineOffer | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const items = Array.isArray(row.items) ? row.items : [];
  return {
    name: String(row.name ?? "Custom routine"),
    note: row.note ? String(row.note) : null,
    forUser: String(row.forUser ?? ""),
    items: items.map((item) => {
      const entry = item as Record<string, unknown>;
      const times = Array.isArray(entry.times)
        ? entry.times.filter((time): time is "morning" | "night" => time === "morning" || time === "night")
        : [];
      return {
        shelfItemId: typeof entry.shelfItemId === "string" ? entry.shelfItemId : null,
        variantId: typeof entry.variantId === "string" ? entry.variantId : null,
        name: String(entry.name ?? "Product"),
        brand: String(entry.brand ?? ""),
        image: String(entry.image ?? ""),
        times: times.length ? times : ["morning"],
      };
    }),
  };
}

export async function loadMomentThread(momentId: string): Promise<MomentThread> {
  const { data, error } = await client().rpc("list_moment_thread", { p_moment_id: momentId });
  if (error) throw error;
  const payload = (data ?? {}) as { moment?: Record<string, unknown>; comments?: Array<Record<string, unknown>> };
  const moment = payload.moment ?? {};
  const rows = payload.comments ?? [];
  const profiles = await getPublicProfiles(
    client(),
    rows.map((row) => String(row.authorId)),
  );
  const commentIds = rows.map((row) => String(row.id));
  const viewerId = (await client().auth.getUser()).data.user?.id ?? null;
  const { data: likeRows } = commentIds.length
    ? await client().from("moment_comment_likes").select("comment_id, user_id").in("comment_id", commentIds)
    : { data: [] as Array<{ comment_id: string; user_id: string }> };
  const likesByComment = new Map<string, string[]>();
  for (const like of likeRows ?? []) {
    const list = likesByComment.get(String(like.comment_id)) ?? [];
    list.push(String(like.user_id));
    likesByComment.set(String(like.comment_id), list);
  }
  const comments: ThreadComment[] = [];
  for (const row of rows) {
    const path = row.progressPath ? String(row.progressPath) : "";
    let progressUrl: string | null = null;
    let progressDay: number | null = null;
    let previousProgressUrl: string | null = null;
    let previousProgressDay: number | null = null;
    if (path) {
      const signed = await client().storage.from("routine-progress").createSignedUrl(path, 60 * 30);
      progressUrl = signed.data?.signedUrl ?? null;
    }
    if (row.progressPhotoId) {
      const photo = await client()
        .from("routine_progress_photos")
        .select("routine_id,routine_day,user_id,captured_at")
        .eq("id", String(row.progressPhotoId))
        .maybeSingle();
      progressDay = photo.data?.routine_day ?? null;
      if (photo.data?.routine_id) {
        const earlier = await client()
          .from("routine_progress_photos")
          .select("storage_path,routine_day")
          .eq("routine_id", photo.data.routine_id)
          .eq("user_id", photo.data.user_id)
          .lt("captured_at", photo.data.captured_at)
          .order("captured_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (earlier.data?.storage_path) {
          const signedPrev = await client().storage.from("routine-progress").createSignedUrl(earlier.data.storage_path, 60 * 30);
          previousProgressUrl = signedPrev.data?.signedUrl ?? null;
          previousProgressDay = earlier.data.routine_day ?? null;
        }
      }
    }
    const profile = profiles.get(String(row.authorId));
    comments.push({
      id: String(row.id),
      authorId: String(row.authorId),
      authorName: profile?.displayName ?? "Member",
      authorAvatar: profile?.avatarUrl ?? null,
      likeCount: likesByComment.get(String(row.id))?.length ?? 0,
      liked: Boolean(viewerId && likesByComment.get(String(row.id))?.includes(viewerId)),
      parentId: row.parentId ? String(row.parentId) : null,
      body: String(row.body ?? ""),
      createdAt: String(row.createdAt),
      pinnedAt: row.pinnedAt ? String(row.pinnedAt) : null,
      attachKind: (row.attachKind as MomentAttachKind | null) ?? null,
      circleJourneyId: row.circleJourneyId ? String(row.circleJourneyId) : null,
      routineId: row.routineId ? String(row.routineId) : null,
      productId: row.productId ? String(row.productId) : null,
      progressPhotoId: row.progressPhotoId ? String(row.progressPhotoId) : null,
      progressUrl,
      progressDay,
      previousProgressUrl,
      previousProgressDay,
      offer: asOffer(row.offer),
      offerStatus: (row.offerStatus as ThreadComment["offerStatus"]) ?? null,
      journeyTitle: row.journeyTitle ? String(row.journeyTitle) : null,
      routineName: row.routineName ? String(row.routineName) : null,
      productName: row.productName ? String(row.productName) : null,
      shelf: Array.isArray(row.shelf)
        ? row.shelf.map((item) => {
            const snap = item as Record<string, unknown>;
            return {
              id: String(snap.id ?? ""),
              name: String(snap.name ?? "Product"),
              brand: String(snap.brand ?? ""),
              image: String(snap.image ?? ""),
            };
          })
        : [],
    });
  }
  return {
    moment: {
      id: String(moment.id ?? momentId),
      authorId: String(moment.authorId ?? ""),
      circleId: moment.circleId ? String(moment.circleId) : null,
      body: moment.body ? String(moment.body) : null,
      createdAt: String(moment.createdAt ?? ""),
      pinnedAt: moment.pinnedAt ? String(moment.pinnedAt) : null,
      circleJourneyId: moment.circleJourneyId ? String(moment.circleJourneyId) : null,
      routineId: moment.routineId ? String(moment.routineId) : null,
      productId: moment.productId ? String(moment.productId) : null,
      journeyTitle: moment.journeyTitle ? String(moment.journeyTitle) : null,
      journeyDay: moment.journeyDay == null ? null : Number(moment.journeyDay),
      journeyDays: moment.journeyDays == null ? null : Number(moment.journeyDays),
      journeyParticipants: Number(moment.journeyParticipants ?? 0),
      routineName: moment.routineName ? String(moment.routineName) : null,
      productName: moment.productName ? String(moment.productName) : null,
    },
    comments,
  };
}

export async function addAttachedComment(input: {
  momentId: string;
  body: string;
  parentId?: string | null;
  attachKind?: MomentAttachKind | null;
  circleJourneyId?: string | null;
  routineId?: string | null;
  productId?: string | null;
  progressPhotoId?: string | null;
}) {
  const { error } = await client().rpc("add_moment_comment_attached", {
    p_moment_id: input.momentId,
    p_body: input.body,
    p_parent_id: input.parentId ?? null,
    p_attach_kind: input.attachKind ?? null,
    p_circle_journey_id: input.circleJourneyId ?? null,
    p_routine_id: input.routineId ?? null,
    p_product_id: input.productId ?? null,
    p_progress_photo_id: input.progressPhotoId ?? null,
  });
  if (error) throw error;
}

export async function offerCommentRoutine(commentId: string, items: RoutineOfferItem[], note: string, name: string) {
  const { error } = await client().rpc("offer_comment_routine", {
    p_comment_id: commentId,
    p_items: items,
    p_note: note,
    p_name: name,
  });
  if (error) throw error;
}

export async function respondCommentRoutine(commentId: string, accept: boolean) {
  const { error } = await client().rpc("respond_comment_routine", { p_comment_id: commentId, p_accept: accept });
  if (error) throw error;
}

export async function pinMomentComment(commentId: string, pinned: boolean) {
  const { error } = await client().rpc("pin_moment_comment", { p_comment_id: commentId, p_pinned: pinned });
  if (error) throw error;
}

export async function pinCircleMoment(momentId: string, pinned: boolean) {
  const { error } = await client().rpc("set_moment_pin", { p_moment_id: momentId, p_pinned: pinned });
  if (error) throw error;
}

export async function attachMomentCard(momentId: string, circleJourneyId: string | null) {
  const { error } = await client().rpc("attach_moment_card", {
    p_moment_id: momentId,
    p_circle_journey_id: circleJourneyId,
    p_routine_id: null,
    p_product_id: null,
  });
  if (error) throw error;
}

export async function circleOwnerVerified(circleId: string) {
  const { data, error } = await client().rpc("circle_owner_verified", { p_circle_id: circleId });
  if (error) throw error;
  return Boolean(data);
}

export async function signedProgressUrl(path: string) {
  const { data } = await client().storage.from("routine-progress").createSignedUrl(path, 60 * 30);
  return data?.signedUrl ?? null;
}

export async function listMyProgressPhotos(userId: string) {
  const { data, error } = await client()
    .from("routine_progress_photos")
    .select("id, storage_path, captured_at, routine_day")
    .eq("user_id", userId)
    .order("captured_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  const rows = data ?? [];
  if (!rows.length) return [] as Array<{ id: string; url: string; routineDay: number | null }>;
  const { data: signed } = await client().storage.from("routine-progress").createSignedUrls(
    rows.map((row) => String(row.storage_path)),
    60 * 30,
  );
  return rows.map((row, index) => ({
    id: String(row.id),
    url: signed?.[index]?.signedUrl ?? "",
    routineDay: row.routine_day == null ? null : Number(row.routine_day),
  }));
}

export { signedCircleMediaUrl };
