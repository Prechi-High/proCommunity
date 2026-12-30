import { signedCircleMediaUrl } from "@/services/circleProgramService";
import { getPublicProfiles } from "@/services/publicProfiles";
import { supabase } from "@/services/authClient";

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

export type MyCircle = {
  id: string;
  name: string;
  description: string | null;
  visibility: string;
  memberCount: number;
  imagePath: string | null;
};

export type ProgramProduct = {
  key: string;
  name: string;
  brand: string;
  image: string;
  productId?: string;
  variantId?: string;
  times: Array<"morning" | "night">;
  frequency: "daily" | "every_other_day" | "specific_days" | "custom";
  weekdays?: number[];
  intervalDays?: number;
};

export type ProgramRoutine = {
  coverPath?: string | null;
  participationMode?: "required" | "recommended" | "open";
  /** circle_routines id, or the activity id for activity-linked routines */
  id: string;
  source: "program" | "activity";
  name: string;
  description: string | null;
  durationDays: number | null;
  tracking: number;
  products: ProgramProduct[];
};

export type ProgramJourney = {
  coverPath?: string | null;
  id: string;
  title: string;
  description: string | null;
  durationDays: number | null;
  status: string;
  routinePolicy: "required" | "recommended" | "open";
  tracking: number;
  routineIds: string[];
};

export type CircleCatalog = {
  journeys: ProgramJourney[];
  routines: ProgramRoutine[];
};

export async function listMyCircles(): Promise<MyCircle[]> {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) return [];
  const { data, error } = await db
    .from("circle_members")
    .select("circles(id,name,description,visibility,member_count,background_image_path,cover_path,status)")
    .eq("user_id", uid)
    .eq("status", "active")
    .limit(50);
  if (error) throw error;
  return (data ?? [])
    .map((row: any) => (Array.isArray(row.circles) ? row.circles[0] : row.circles))
    .filter((circle: any) => circle && circle.status === "active")
    .map((circle: any) => ({
      id: String(circle.id),
      name: String(circle.name),
      description: circle.description ?? null,
      visibility: String(circle.visibility),
      memberCount: Number(circle.member_count ?? 0),
      imagePath: circle.background_image_path ?? circle.cover_path ?? null,
    }));
}

export type CircleUpdate = {
  id: string;
  circleId: string;
  circleName: string;
  authorName: string;
  body: string;
  createdAt: string;
  fromCreator: boolean;
  mediaUrl?: string | null;
  mediaIsVideo?: boolean;
};

/** Recent posts from the member's circles. Kept apart from routine records. */
export async function listCircleUpdates(): Promise<CircleUpdate[]> {
  const db = client();
  const circles = await listMyCircles();
  if (circles.length === 0) return [];
  const ids = circles.map((circle) => circle.id);
  const [owners, moments, content] = await Promise.all([
    db.from("circles").select("id,owner_id").in("id", ids),
    db
      .from("moments")
      .select("id,circle_id,author_id,body,created_at")
      .in("circle_id", ids)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(12),
    db
      .from("circle_content")
      .select("id,circle_id,author_id,body,created_at")
      .in("circle_id", ids)
      .eq("status", "published")
      .in("type", ["question", "experience"])
      .order("created_at", { ascending: false })
      .limit(12),
  ]);
  if (moments.error) throw moments.error;
  if (content.error) throw content.error;
  const rows = [...(moments.data ?? []), ...(content.data ?? [])];
  const authorIds = [...new Set(rows.map((row) => String(row.author_id)))];
  const names = await getPublicProfiles(db, authorIds);
  const momentIds = (moments.data ?? []).map((row) => String(row.id));
  const { data: media } = momentIds.length
    ? await db.from("moment_media").select("moment_id,storage_path,media_type").in("moment_id", momentIds).eq("sort_order", 0)
    : { data: [] as Array<{ moment_id: string; storage_path: string; media_type: string }> };
  const thumbnails = new Map(
    await Promise.all(
      (media ?? []).map(
        async (item) => [String(item.moment_id), { url: await signedCircleMediaUrl(item.storage_path), video: item.media_type === "video" }] as const,
      ),
    ),
  );
  const ownerByCircle = new Map((owners.data ?? []).map((row) => [String(row.id), String(row.owner_id)]));
  const circleNames = new Map(circles.map((circle) => [circle.id, circle.name]));
  return rows
    .map((row) => ({
      id: String(row.id),
      circleId: String(row.circle_id),
      circleName: circleNames.get(String(row.circle_id)) ?? "Circle",
      authorName: names.get(String(row.author_id))?.displayName ?? "Member",
      body: row.body ?? "Shared a new Moment",
      createdAt: String(row.created_at),
      fromCreator: ownerByCircle.get(String(row.circle_id)) === String(row.author_id),
      mediaUrl: thumbnails.get(String(row.id))?.url ?? null,
      mediaIsVideo: thumbnails.get(String(row.id))?.video ?? false,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listMyActiveJourneys(): Promise<Array<{ id: string; title: string; hasRoutine: boolean }>> {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) return [];
  const { data, error } = await db
    .from("journeys")
    .select("id,title,journey_routines(detached_at)")
    .eq("user_id", uid)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    id: String(row.id),
    title: String(row.title),
    hasRoutine: (row.journey_routines ?? []).some((link: any) => !link.detached_at),
  }));
}

function parseDefinitionProducts(definition: any): ProgramProduct[] {
  const list = Array.isArray(definition?.products) ? definition.products : [];
  return list
    .slice()
    .sort((a: any, b: any) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0))
    .map((item: any, index: number) => {
      const times: Array<"morning" | "night"> = Array.isArray(item.times)
        ? item.times.filter((t: unknown) => t === "morning" || t === "night")
        : item.sectionKey === "night"
          ? ["night"]
          : item.sectionKey === "both" || item.frequencyType === "twice_daily"
            ? ["morning", "night"]
            : ["morning"];
      const frequency =
        item.frequency ??
        (item.frequencyType === "weekly" ? "specific_days" : item.frequencyType === "interval" ? "custom" : "daily");
      return {
        key: `${index}-${item.name ?? "product"}`,
        name: String(item.name ?? "Product"),
        brand: String(item.brand ?? ""),
        image: String(item.image ?? ""),
        productId: item.productId,
        variantId: item.variantId,
        times: times.length ? times : ["morning"],
        frequency,
        weekdays: item.weekdays,
        intervalDays: item.intervalDays,
      } satisfies ProgramProduct;
    });
}

export async function loadCircleCatalog(circleId: string): Promise<CircleCatalog> {
  const db = client();
  const [journeysRes, routinesRes, countsRes, activitiesRes] = await Promise.all([
    db
      .from("circle_journeys")
      .select("id,title,description,goal,target_type,target_value,status,routine_policy,linked_circle_routine_id,cover_path")
      .eq("circle_id", circleId)
      .in("status", ["scheduled", "active"])
      .order("created_at", { ascending: false })
      .limit(30),
    db
      .from("circle_routines")
      .select("id,name,description,definition,duration_days,status,participation_mode,cover_path")
      .eq("circle_id", circleId)
      .in("status", ["scheduled", "active"])
      .order("created_at", { ascending: false })
      .limit(30),
    db.rpc("get_circle_program_counts", { p_circle_id: circleId }),
    db
      .from("circle_activities")
      .select("id,title,description,routine_id,start_at,end_at,status")
      .eq("circle_id", circleId)
      .not("routine_id", "is", null)
      .in("status", ["scheduled", "active"])
      .limit(20),
  ]);
  if (journeysRes.error) throw journeysRes.error;
  if (routinesRes.error) throw routinesRes.error;
  if (countsRes.error) throw countsRes.error;

  const counts = (countsRes.data ?? {}) as { journeys?: Record<string, number>; routines?: Record<string, number> };
  const journeyIds = (journeysRes.data ?? []).map((row) => row.id);
  const { data: links, error: linkError } = journeyIds.length
    ? await db
        .from("circle_journey_routines")
        .select("circle_journey_id,circle_routine_id,sort_order")
        .in("circle_journey_id", journeyIds)
        .order("sort_order")
    : { data: [] as Array<{ circle_journey_id: string; circle_routine_id: string }>, error: null };
  if (linkError) throw linkError;

  const routines: ProgramRoutine[] = (routinesRes.data ?? []).map((row) => ({
    id: String(row.id),
    source: "program",
    coverPath: row.cover_path ?? null,
    participationMode: row.participation_mode,
    name: row.name,
    description: row.description ?? null,
    durationDays: row.duration_days ?? (row.definition as any)?.durationDays ?? null,
    tracking: Number(counts.routines?.[row.id] ?? 0),
    products: parseDefinitionProducts(row.definition),
  }));

  // Activities that share a creator routine expose it through the preview function.
  const previews = await Promise.all(
    (activitiesRes.data ?? []).map(async (activity) => {
      const { data, error } = await db.rpc("get_circle_routine_preview", {
        p_circle_id: circleId,
        p_routine_id: activity.routine_id,
      });
      if (error || !data) return null;
      const preview = data as { name?: string; allProducts?: any[] };
      return {
        id: String(activity.id),
        source: "activity" as const,
        name: preview.name || activity.title,
        description: activity.description ?? activity.title,
        durationDays:
          activity.start_at && activity.end_at
            ? Math.max(1, Math.round((Date.parse(activity.end_at) - Date.parse(activity.start_at)) / 86400000))
            : null,
        tracking: 0,
        products: (preview.allProducts ?? []).map((item: any, index: number) => ({
          key: `${index}-${item.id}`,
          name: String(item.productName ?? "Product"),
          brand: String(item.brand ?? ""),
          image: String(item.image ?? ""),
          productId: item.productId,
          variantId: item.variantId,
          times: ["morning"] as Array<"morning" | "night">,
          frequency: "daily" as const,
        })),
      } satisfies ProgramRoutine;
    }),
  );

  return {
    journeys: (journeysRes.data ?? []).map((row) => {
      const linked = (links ?? []).filter((link) => link.circle_journey_id === row.id).map((link) => String(link.circle_routine_id));
      if (row.linked_circle_routine_id && !linked.includes(row.linked_circle_routine_id)) {
        linked.unshift(row.linked_circle_routine_id);
      }
      return {
        id: String(row.id),
        title: row.title,
        coverPath: row.cover_path ?? null,
        description: row.goal ?? row.description ?? null,
        durationDays: row.target_value ?? null,
        status: row.status,
        routinePolicy: row.routine_policy,
        tracking: Number(counts.journeys?.[row.id] ?? 0),
        routineIds: linked,
      } satisfies ProgramJourney;
    }),
    routines: [...routines, ...previews.filter((item) => item !== null)],
  };
}
