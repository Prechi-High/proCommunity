import { supabase } from "./authClient";
import { resolveInvokeFailure } from "./supabaseInvoke";
import type { ContextView, MainRoute, UpdateNotification } from "@/types/unmask";

export type InAppNotificationRow = {
  id: string;
  notification_type: string;
  title: string;
  body: string;
  payload?: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
  dedupe_key?: string;
};

function formatTimeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function mapToUpdate(row: InAppNotificationRow): UpdateNotification {
  const payload = row.payload ?? {};
  let targetRoute: MainRoute | undefined;
  let targetContext: ContextView | undefined;

  if (row.notification_type === "low_product") {
    targetRoute = "routine";
    const shelfItemId = payload.shelf_item_id;
    if (typeof shelfItemId === "string" && shelfItemId) {
      targetContext = { type: "product", id: shelfItemId };
    }
  }
  const momentId = payload.moment_id;
  if (typeof momentId === "string" && momentId) {
    targetContext = { type: "moment", id: momentId };
  }
  const postId = payload.post_id;
  if (typeof postId === "string" && postId) {
    targetContext = { type: "post", id: postId };
  }
  const actorId = payload.actor_id;
  if (row.notification_type === "profile_follow" && typeof actorId === "string" && actorId) {
    targetContext = { type: "creator", id: actorId };
  }

  return {
    id: row.id,
    title: row.title,
    detail: row.body,
    timeAgo: formatTimeAgo(row.created_at),
    unread: !row.read_at,
    targetRoute,
    targetContext,
  };
}

export async function fetchInAppNotifications(): Promise<{
  updates: UpdateNotification[];
  unread: number;
}> {
  if (!supabase) return { updates: [], unread: 0 };
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return { updates: [], unread: 0 };

  const { data, error } = await supabase.functions.invoke("in-app-notifications", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (error) {
    console.warn("in-app notifications load failed", await resolveInvokeFailure(error, data));
    return { updates: [], unread: 0 };
  }
  const rows = Array.isArray((data as any)?.notifications)
    ? ((data as any).notifications as InAppNotificationRow[])
    : [];
  const updates = rows.map(mapToUpdate);
  const unread = Number((data as any)?.unread ?? updates.filter((u) => u.unread).length);
  return { updates, unread };
}

export async function markInAppNotificationsRead(ids: string[]): Promise<void> {
  if (!supabase || !ids.length) return;
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return;

  await supabase.functions.invoke("in-app-notifications", {
    body: { action: "mark_read", ids },
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function markAllInAppNotificationsRead(): Promise<void> {
  if (!supabase) return;
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return;

  await supabase.functions.invoke("in-app-notifications", {
    body: { action: "mark_all_read" },
    headers: { Authorization: `Bearer ${token}` },
  });
}