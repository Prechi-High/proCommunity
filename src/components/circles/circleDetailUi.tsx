import { useEffect, useState } from "react";
import { card, muted } from "@/components/routine/routineUi";
import { supabase } from "@/services/authClient";
import { signedCircleMediaUrl, type CircleContentItem } from "@/services/circleProgramService";
import { getPublicProfiles, type PublicProfile } from "@/services/publicProfiles";

export function useProfiles(userIds: string[]) {
  const [profiles, setProfiles] = useState<Map<string, PublicProfile>>(new Map());
  const key = [...new Set(userIds)].sort().join(",");
  useEffect(() => {
    if (!supabase || !key) return;
    let cancelled = false;
    void getPublicProfiles(supabase, key.split(",")).then((next) => !cancelled && setProfiles(next));
    return () => {
      cancelled = true;
    };
  }, [key]);
  return (userId: string) => profiles.get(userId)?.displayName ?? "Member";
}

export function useSignedMedia(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    void signedCircleMediaUrl(path).then((next) => !cancelled && setUrl(next));
    return () => {
      cancelled = true;
    };
  }, [path]);
  return url;
}

export function Stats({ items }: { items: Array<[string, string | number]> }) {
  return (
    <dl className="grid grid-cols-2 gap-2">
      {items.map(([label, value]) => (
        <div key={label} className={card}>
          <dt className={`text-[12px] ${muted}`}>{label}</dt>
          <dd className="text-[22px] font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ContentList({ items, nameOf, empty }: { items: CircleContentItem[]; nameOf: (id: string) => string; empty: string }) {
  if (!items.length) return <p className={`text-[13px] ${muted}`}>{empty}</p>;
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <article key={item.id} className={card}>
          <p className={`text-[11px] font-semibold uppercase ${muted}`}>
            {item.type} · {nameOf(item.authorId)}
          </p>
          <p className="mt-1 text-[14px]">{item.body}</p>
        </article>
      ))}
    </div>
  );
}

export function dateRange(start: string | null, end: string | null): string | null {
  const format = (value: string) => new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  if (start && end) return `${format(start)} to ${format(end)}`;
  if (start) return `Starts ${format(start)}`;
  return end ? `Ends ${format(end)}` : null;
}

/** Calendar day of a program, or null before it starts. */
export function programDay(start: string | null, total: number | null): number | null {
  if (!start) return null;
  const startDay = new Date(start).setHours(0, 0, 0, 0);
  const day = Math.floor((new Date().setHours(0, 0, 0, 0) - startDay) / 86400000) + 1;
  if (day < 1) return null;
  return total ? Math.min(day, total) : day;
}
