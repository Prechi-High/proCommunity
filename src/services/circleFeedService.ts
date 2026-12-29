import { programDay } from "@/components/circles/circleDetailUi";
import { supabase } from "@/services/authClient";
import {
  listCircleMoments,
  signedCircleMediaUrl,
  type CircleJourneyProgram,
  type CircleMoment,
  type CircleRoutineProgram,
} from "@/services/circleProgramService";
import * as circleService from "@/services/circleService";
import { getPublicProfiles } from "@/services/publicProfiles";
import type { Routine, TrackedJourney } from "@/types/unmask";

export type CircleFeedContent = {
  id: string;
  circleId: string;
  body: string | null;
  type: string;
  createdAt: string;
  routineId: string | null;
  journeyId: string | null;
  authorId: string | null;
  authorName: string;
  authorAvatar: string | null;
  media: Array<{ url: string; media_type: string }>;
};

export type LinkedJourneyMeta = {
  id: string;
  title: string;
  targetType: string | null;
  targetValue: number | null;
  startedAt: string | null;
  circleJourneyId: string | null;
  image: string | null;
};

export type LinkedRoutineMeta = {
  id: string;
  title: string;
  stepCount: number | null;
  coverUrl: string | null;
};

export type AttachedJourneyCard = {
  id: string;
  title: string;
  subtitle: string;
  coverPath: string | null;
  coverUrl: string | null;
  circleJourneyId: string | null;
};

export type AttachedRoutineCard = {
  id: string;
  title: string;
  subtitle: string;
  coverUrl: string | null;
  contentId?: string;
  isOwned?: boolean;
};

export type CircleFeedLoadResult = {
  moments: CircleMoment[];
  content: CircleFeedContent[];
  linkedJourneys: Map<string, LinkedJourneyMeta>;
  linkedRoutines: Map<string, LinkedRoutineMeta>;
};

export function circleTimeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export function cleanCirclePostBody(body: string | null | undefined): string {
  return (body ?? "")
    .replace(/\s*Media:\s*\S+/gi, "")
    .replace(/\[(?:journey|routine):[0-9a-f-]{36}\]/gi, "")
    .trim();
}

export function circleTypeLabel(type: string): string {
  if (type === "question") return "#Question";
  if (type === "experience") return "#Experience";
  if (type === "progress") return "#Progress";
  if (type === "tip") return "#Tips";
  if (type === "update") return "#Update";
  if (type.startsWith("#")) return type;
  return type ? `#${type[0].toUpperCase()}${type.slice(1)}` : "#Post";
}

/**
 * Underlying shared loader for Circle posts (circle_content, circle_moments,
 * circle_content_media, author profiles, and get_circle_post_attachments).
 * Used by both CircleHome and HomePage (Circles tab).
 */
export async function loadCircleFeedContent(options: {
  circleId?: string;
  circleIds?: string[];
  limit?: number;
}): Promise<CircleFeedLoadResult> {
  const limit = options.limit ?? 20;
  const singleCircleId = options.circleId;
  const multiCircleIds = options.circleIds?.filter(Boolean) ?? [];

  if (!singleCircleId && multiCircleIds.length === 0) {
    return {
      moments: [],
      content: [],
      linkedJourneys: new Map(),
      linkedRoutines: new Map(),
    };
  }

  type CircleContentRow = Awaited<ReturnType<typeof circleService.listCircleQuestionsAndExperiences>>[number];
  let momentRows: CircleMoment[] = [];
  let contentRows: CircleContentRow[] = [];

  if (singleCircleId) {
    const [mRows, cRows] = await Promise.all([
      listCircleMoments(singleCircleId, limit).catch(() => [] as CircleMoment[]),
      circleService.listCircleQuestionsAndExperiences(singleCircleId, limit).catch(() => [] as CircleContentRow[]),
    ]);
    momentRows = mRows;
    contentRows = cRows;
  } else if (supabase && multiCircleIds.length > 0) {
    const [mResults, cResult] = await Promise.all([
      Promise.all(multiCircleIds.slice(0, 8).map((cid) => listCircleMoments(cid, Math.min(limit, 12)).catch(() => [] as CircleMoment[]))),
      supabase
        .from("circle_content")
        .select(
          "id, circle_id, activity_id, author_id, type, visibility, body, status, expires_at, created_at, journey_id, routine_id, product_id",
        )
        .in("circle_id", multiCircleIds)
        .in("type", ["question", "experience"])
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(limit)
        .then((res) => (res.error ? [] : (res.data as CircleContentRow[] | null) ?? []), () => []),
    ]);
    momentRows = mResults.flat().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
    contentRows = cResult;
  }

  const ids = contentRows.map((row) => row.id);
  const mediaRows =
    ids.length && supabase
      ? ((await supabase.from("circle_content_media").select("content_id, storage_path, media_type, sort_order").in("content_id", ids).order("sort_order", { ascending: true })).data ?? [])
      : [];
  const urls = await Promise.all(
    mediaRows.map(async (row) => ({ ...row, url: await signedCircleMediaUrl(String(row.storage_path)) })),
  );
  const mediaByContent = new Map<string, Array<{ url: string; media_type: string }>>();
  for (const row of urls) {
    if (!row.url) continue;
    const list = mediaByContent.get(String(row.content_id)) ?? [];
    list.push({ url: row.url, media_type: String(row.media_type) });
    mediaByContent.set(String(row.content_id), list);
  }

  const profiles = supabase
    ? await getPublicProfiles(
        supabase,
        contentRows.map((row) => row.author_id).filter(Boolean),
      )
    : new Map();

  const content: CircleFeedContent[] = contentRows.map((row) => {
    const profile = profiles.get(String(row.author_id));
    return {
      id: row.id,
      circleId: row.circle_id,
      body: row.body ?? null,
      type: row.type,
      createdAt: row.created_at,
      routineId: row.routine_id ?? null,
      journeyId: row.journey_id ?? null,
      authorId: row.author_id ?? null,
      authorName: profile?.displayName || "Member",
      authorAvatar: profile?.avatarUrl ?? null,
      media: mediaByContent.get(row.id) ?? [],
    };
  });

  const nextJourneys = new Map<string, LinkedJourneyMeta>();
  const nextRoutines = new Map<string, LinkedRoutineMeta>();
  const attachedIds = contentRows.filter((row) => row.journey_id || row.routine_id).map((row) => row.id);

  if (attachedIds.length && supabase) {
    const { data: rpcRows } = await supabase
      .rpc("get_circle_post_attachments", { p_content_ids: attachedIds })
      .then((res) => res, () => ({ data: null }));
    if (Array.isArray(rpcRows)) {
      for (const entry of rpcRows as Array<{
        journey?: (LinkedJourneyMeta & { id?: string }) | null;
        routine?: (LinkedRoutineMeta & { id?: string }) | null;
      }>) {
        if (entry.journey?.id) {
          nextJourneys.set(String(entry.journey.id), {
            id: String(entry.journey.id),
            title: String(entry.journey.title ?? "Journey"),
            targetType: entry.journey.targetType ? String(entry.journey.targetType) : null,
            targetValue: typeof entry.journey.targetValue === "number" ? entry.journey.targetValue : null,
            startedAt: entry.journey.startedAt ? String(entry.journey.startedAt) : null,
            circleJourneyId: entry.journey.circleJourneyId ? String(entry.journey.circleJourneyId) : null,
            image: entry.journey.image ? String(entry.journey.image) : null,
          });
        }
        if (entry.routine?.id) {
          nextRoutines.set(String(entry.routine.id), {
            id: String(entry.routine.id),
            title: String(entry.routine.title ?? "Routine"),
            stepCount: typeof entry.routine.stepCount === "number" ? entry.routine.stepCount : null,
            coverUrl: entry.routine.coverUrl ? String(entry.routine.coverUrl) : null,
          });
        }
      }
    }
  }

  const missingJourneyIds = [
    ...new Set(
      [...contentRows.map((row) => row.journey_id), ...momentRows.map((moment) => moment.journey_id)].filter(
        (id): id is string => Boolean(id) && !nextJourneys.has(String(id)),
      ),
    ),
  ];
  if (missingJourneyIds.length && supabase) {
    const { data: jRows } = await supabase
      .from("journeys")
      .select("id, title, target_type, target_value, started_at, circle_journey_id, legacy_image")
      .in("id", missingJourneyIds)
      .then((res) => res, () => ({ data: null }));
    for (const row of jRows ?? []) {
      nextJourneys.set(String(row.id), {
        id: String(row.id),
        title: String(row.title ?? "Journey"),
        targetType: row.target_type ? String(row.target_type) : null,
        targetValue: typeof row.target_value === "number" ? row.target_value : null,
        startedAt: row.started_at ? String(row.started_at) : null,
        circleJourneyId: row.circle_journey_id ? String(row.circle_journey_id) : null,
        image: row.legacy_image ? String(row.legacy_image) : null,
      });
    }
  }

  const missingRoutineIds = [
    ...new Set(
      [...contentRows.map((row) => row.routine_id), ...momentRows.map((moment) => moment.routine_id)].filter(
        (id): id is string => Boolean(id) && !nextRoutines.has(String(id)),
      ),
    ),
  ];
  if (missingRoutineIds.length && supabase) {
    const { data: rRows } = await supabase
      .from("routines")
      .select("id, name")
      .in("id", missingRoutineIds)
      .then((res) => res, () => ({ data: null }));
    for (const row of rRows ?? []) {
      nextRoutines.set(String(row.id), {
        id: String(row.id),
        title: String(row.name ?? "Routine"),
        stepCount: null,
        coverUrl: null,
      });
    }
  }

  return {
    moments: momentRows,
    content,
    linkedJourneys: nextJourneys,
    linkedRoutines: nextRoutines,
  };
}

export function resolveCircleJourneyCard(params: {
  circleJourneyId: string | null;
  journeyId: string | null;
  journeys?: CircleJourneyProgram[];
  userJourneys?: TrackedJourney[];
  linkedJourneys: Map<string, LinkedJourneyMeta>;
  circleCoverPath?: string | null;
}): AttachedJourneyCard | null {
  const { circleJourneyId, journeyId, journeys = [], userJourneys = [], linkedJourneys, circleCoverPath = null } = params;
  const program = circleJourneyId ? journeys.find((j) => j.id === circleJourneyId) : undefined;
  if (program) {
    const day = programDay(program.start_at, program.target_value);
    return {
      id: program.id,
      title: program.title,
      subtitle: day
        ? `Day ${day}${program.target_value ? ` of ${program.target_value}` : ""}`
        : program.target_value
          ? `${program.target_value} days`
          : "Journey",
      coverPath: program.cover_path || circleCoverPath,
      coverUrl: null,
      circleJourneyId: program.id,
    };
  }
  if (!journeyId) return null;
  const remote = linkedJourneys.get(journeyId);
  const local = userJourneys.find((j) => j.id === journeyId);
  const linkedCircleId = remote?.circleJourneyId ?? local?.circleJourneyId ?? null;
  if (linkedCircleId) {
    const matched = journeys.find((j) => j.id === linkedCircleId);
    if (matched) {
      const day = programDay(matched.start_at, matched.target_value);
      return {
        id: matched.id,
        title: matched.title,
        subtitle: day
          ? `Day ${day}${matched.target_value ? ` of ${matched.target_value}` : ""}`
          : matched.target_value
            ? `${matched.target_value} days`
            : "Journey",
        coverPath: matched.cover_path || circleCoverPath,
        coverUrl: null,
        circleJourneyId: matched.id,
      };
    }
  }
  const title = remote?.title || local?.title;
  if (!title) return null;
  const totalDays =
    remote?.targetType === "weeks" && remote.targetValue
      ? remote.targetValue * 7
      : local?.targetType === "weeks" && local.targetValue
        ? local.targetValue * 7
        : (remote?.targetValue ?? local?.targetValue ?? null);
  const day = programDay(remote?.startedAt ?? null, totalDays);
  const subtitleParts = [
    day ? `Day ${day}${totalDays ? ` of ${totalDays}` : ""}` : totalDays ? `${totalDays} days` : "Journey",
  ];
  if (local?.usageDuration && !day) subtitleParts.push(local.usageDuration);
  return {
    id: journeyId,
    title,
    subtitle: subtitleParts.join(" · "),
    coverPath: circleCoverPath,
    coverUrl: remote?.image || local?.heroImage || local?.image || null,
    circleJourneyId: linkedCircleId,
  };
}

export function resolveCircleRoutineCard(params: {
  routineId: string | null;
  contentId?: string;
  routines?: Routine[];
  programs?: CircleRoutineProgram[];
  linkedRoutines: Map<string, LinkedRoutineMeta>;
}): AttachedRoutineCard | null {
  const { routineId, contentId, routines = [], programs = [], linkedRoutines } = params;
  if (!routineId) return null;
  const remote = linkedRoutines.get(routineId);
  const local = routines.find((r) => r.id === routineId);
  const program = programs.find((p) => p.id === routineId);
  if (local) {
    const steps = local.steps?.length ?? 0;
    const parts = ["Routine"];
    if (local.dayCount > 0) parts.push(`Day ${local.dayCount}${local.totalDays ? ` of ${local.totalDays}` : ""}`);
    if (steps > 0) parts.push(`${steps} step${steps === 1 ? "" : "s"}`);
    return {
      id: local.id,
      title: local.title,
      subtitle: parts.join(" · "),
      coverUrl: local.coverImage ?? null,
      contentId,
      isOwned: true,
    };
  }
  if (remote) {
    const parts = ["Routine"];
    if (remote.stepCount && remote.stepCount > 0) {
      parts.push(`${remote.stepCount} step${remote.stepCount === 1 ? "" : "s"}`);
    } else if (contentId) {
      parts.push("Tap to view plan");
    }
    return {
      id: remote.id,
      title: remote.title,
      subtitle: parts.join(" · "),
      coverUrl: remote.coverUrl,
      contentId,
      isOwned: false,
    };
  }
  if (program) {
    return {
      id: program.id,
      title: program.name,
      subtitle: program.duration_days ? `Routine · ${program.duration_days} days` : "Circle routine",
      coverUrl: null,
      contentId,
      isOwned: false,
    };
  }
  return {
    id: routineId,
    title: "Attached routine",
    subtitle: contentId ? "Routine · Tap to view plan" : "Routine",
    coverUrl: null,
    contentId,
    isOwned: false,
  };
}
