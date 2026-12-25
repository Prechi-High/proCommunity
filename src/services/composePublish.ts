import type { PostType } from "@/services/communityPostRules";
import type { ResolvedTag } from "@/services/communityPostService";

export const COMPOSE_WORKING_KEY = "unmask-compose-working-v1";
export const COMPOSE_DRAFTS_KEY = "unmask-compose-drafts-v1";
export const COMPOSE_PENDING_KEY = "unmask-compose-pending-v1";

export const OFFLINE_PUBLISH_MESSAGE =
  "No connection. Your post is saved on this device. We'll try again when you're online.";
export const PUBLISH_FAILED_MESSAGE =
  "We couldn't publish your post. Your text is still here. Try again.";
export const PUBLISH_SUCCESS_MESSAGE = "Your post is published.";

export interface ComposeAttached extends ResolvedTag {
  searchName: string;
}

export interface ComposeWorkingDraft {
  mode: PostType;
  body: string;
  attached: ComposeAttached[];
  shareSkinType: boolean;
  draftId: string | null;
  updatedAt: string;
}

export interface ComposeSavedDraft extends ComposeWorkingDraft {
  id: string;
}

export interface ComposePendingPublish extends ComposeWorkingDraft {
  publish: boolean;
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readJson<T>(key: string, fallback: T): T {
  const store = storage();
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  const store = storage();
  if (!store) return;
  store.setItem(key, JSON.stringify(value));
}

export function readWorkingDraft(): ComposeWorkingDraft | null {
  return readJson<ComposeWorkingDraft | null>(COMPOSE_WORKING_KEY, null);
}

export function writeWorkingDraft(draft: ComposeWorkingDraft) {
  if (!draft.body.trim() && draft.attached.length === 0) {
    clearWorkingDraft();
    return;
  }
  writeJson(COMPOSE_WORKING_KEY, draft);
}

export function clearWorkingDraft() {
  storage()?.removeItem(COMPOSE_WORKING_KEY);
}

export function readSavedDrafts(): ComposeSavedDraft[] {
  const rows = readJson<ComposeSavedDraft[]>(COMPOSE_DRAFTS_KEY, []);
  return Array.isArray(rows) ? rows : [];
}

export function saveLocalDraft(draft: ComposeWorkingDraft): ComposeSavedDraft {
  const saved: ComposeSavedDraft = {
    ...draft,
    id: draft.draftId || `local-${Date.now()}`,
    updatedAt: new Date().toISOString(),
  };
  const next = [saved, ...readSavedDrafts().filter((row) => row.id !== saved.id)];
  writeJson(COMPOSE_DRAFTS_KEY, next);
  return saved;
}

export function removeLocalDraft(id: string) {
  writeJson(
    COMPOSE_DRAFTS_KEY,
    readSavedDrafts().filter((row) => row.id !== id),
  );
}

export function readPendingPublish(): ComposePendingPublish | null {
  return readJson<ComposePendingPublish | null>(COMPOSE_PENDING_KEY, null);
}

export function writePendingPublish(draft: ComposePendingPublish) {
  writeJson(COMPOSE_PENDING_KEY, draft);
}

export function clearPendingPublish() {
  storage()?.removeItem(COMPOSE_PENDING_KEY);
}

export function isOfflineError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err ?? "");
  return /failed to fetch|networkerror|network request failed|load failed|offline/i.test(message);
}

export function humanPublishError(err: unknown, online = true): string {
  console.error(err);
  if (!online || isOfflineError(err)) return OFFLINE_PUBLISH_MESSAGE;
  return PUBLISH_FAILED_MESSAGE;
}
