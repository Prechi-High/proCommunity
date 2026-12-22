import { isNearFinish } from "./depletion.ts";

export const NEAR_FINISH_DEDUPE_PREFIX = "low_product:container:";

export function nearFinishDedupeKey(containerId: string): string {
  return `${NEAR_FINISH_DEDUPE_PREFIX}${containerId}`;
}

export function parseNearFinishDedupeKey(dedupeKey: string): string | null {
  if (!dedupeKey.startsWith(NEAR_FINISH_DEDUPE_PREFIX)) return null;
  const id = dedupeKey.slice(NEAR_FINISH_DEDUPE_PREFIX.length).trim();
  return id || null;
}

/**
 * Whether a container is eligible for a near-finish in-app alert (within window, has finish date).
 */
export function containerEligibleForNearFinishAlert(
  estimatedFinishAt: string | Date | null | undefined,
  withinDays = 7,
  now = new Date(),
): boolean {
  return isNearFinish(estimatedFinishAt, withinDays, now);
}

export type LowProductPref = { enabled: boolean; routineId?: string | null };

/**
 * Returns true if at least one preference allows low_product notifications.
 * When no prefs exist, default to enabled (user has not opted out globally).
 */
export function lowProductNotificationsEnabled(
  prefs: LowProductPref[],
  routineIdsOnShelf: string[],
): boolean {
  if (!prefs.length) return true;

  const global = prefs.find((p) => !p.routineId);
  if (global && !global.enabled) return false;

  const routinePrefs = prefs.filter((p) => p.routineId && routineIdsOnShelf.includes(p.routineId));
  if (routinePrefs.length === 0) {
    return global?.enabled !== false;
  }
  return routinePrefs.some((p) => p.enabled);
}