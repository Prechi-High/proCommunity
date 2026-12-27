import { CircleBackgroundMedia } from "@/components/circles/CircleBackgroundMedia";
import { useCallback, useEffect, useRef, useState } from "react";
import { Users } from "lucide-react";
import { supabase } from "@/services/authClient";
import * as circleService from "@/services/circleService";
import type { Circle } from "@/types/unmask";
import { useUnmaskStore } from "@/store/useUnmaskStore";

type Props = {
  onSelectCircle: (circleId: string) => void;
  onJoinCircle?: (circleId: string) => void;
};

export function CircleDiscoverRail({ onSelectCircle, onJoinCircle }: Props) {
  const [circles, setCircles] = useState<Circle[]>([]);
  const [joinedIds, setJoinedIds] = useState<Set<string>>(() => new Set());
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const loadGeneration = useRef(0);

  const syncMembership = useCallback(async () => {
    if (!supabase) return;
    try {
      const [activeList, pendingList] = await Promise.all([
        circleService.listMyActiveMembershipCircleIds(),
        circleService.listMyPendingMembershipCircleIds(),
      ]);
      const active = new Set(activeList);
      const pending = new Set(pendingList);
      setJoinedIds(active);
      setPendingIds(pending);
      useUnmaskStore.setState((s) => ({
        joinedCircles: {
          ...s.joinedCircles,
          ...Object.fromEntries([...active].map((id) => [id, true])),
        },
      }));
    } catch {
      /* optional when logged out */
    }
  }, []);

  const load = useCallback(async () => {
    if (!supabase) return;
    const generation = ++loadGeneration.current;
    setLoading(true);
    setError(null);
    try {
      const [rows] = await Promise.all([
        circleService.listDiscoverCirclesWithMembership(12),
        syncMembership(),
      ]);
      if (generation !== loadGeneration.current) return;
      setCircles(rows);
    } catch (e) {
      if (generation !== loadGeneration.current) return;
      setError(e instanceof Error ? e.message : "Could not load Circles");
    } finally {
      if (generation === loadGeneration.current) setLoading(false);
    }
  }, [syncMembership]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void load();
    });
    return () => subscription.unsubscribe();
  }, [load]);

  const handleJoin = async (circleId: string) => {
    if (!supabase || joinedIds.has(circleId) || pendingIds.has(circleId)) return;
    setJoiningId(circleId);
    try {
      const result = await circleService.joinCircle(circleId);
      onJoinCircle?.(circleId);
      if (result === "pending") {
        setPendingIds((prev) => new Set(prev).add(circleId));
        setError("Request sent — creator approval pending.");
      } else {
        setJoinedIds((prev) => new Set(prev).add(circleId));
        useUnmaskStore.getState().joinCircle(circleId);
        setError(null);
      }
      await syncMembership();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Join failed");
    } finally {
      setJoiningId(null);
    }
  };

  if (!supabase) return null;

  return (
    <section className="space-y-3" aria-labelledby="discover-circles-heading">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2
            id="discover-circles-heading"
            className="text-[20px] font-bold tracking-[-0.02em] text-[#2A060D] dark:text-[#F5F3F2]"
          >
            Circles for you
          </h2>
          <p className="text-[13px] text-[#6B575A] dark:text-[#B9A8AC] mt-0.5">
            Join like-minded skincare lovers, follow journeys, and get real support.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="text-[13px] font-semibold text-[#8B2942] dark:text-[#F0A8B8] shrink-0"
        >
          Refresh
        </button>
      </div>

      {error ? (
        <p className="text-[13px] text-[#8B2942] dark:text-[#F0A8B8]" role="status">
          {error}
        </p>
      ) : null}

      {loading && circles.length === 0 ? (
        <p className="text-[13px] text-[#6B575A]">Loading Circles…</p>
      ) : null}

      {!loading && circles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E8D8DA] dark:border-[#3A2A2E] p-6 text-center">
          <p className="text-[14px] text-[#6B575A] dark:text-[#B9A8AC]">
            No public Circles yet. Creators can open one from Studio.
          </p>
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {circles.map((c) => {
            const joined = joinedIds.has(c.id);
            const pending = pendingIds.has(c.id);
            return (
              <article key={c.id} className="relative min-w-[280px] max-w-[280px] h-[220px] shrink-0 overflow-hidden rounded-[22px] bg-[#2A0A1A] text-white">
                <CircleBackgroundMedia circleId={c.id} mode="discover" fallbackImage={c.coverImage} className="absolute inset-0 h-full w-full" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />
                <button type="button" onClick={() => onSelectCircle(c.id)} className="absolute inset-0 text-left">
                  <span className="absolute left-3 top-3 rounded-full bg-black/40 px-2 py-0.5 text-[11px]">▶</span>
                  <span className="absolute inset-x-3 bottom-14">
                    <span className="block text-[16px] font-bold leading-tight">{c.name}</span>
                    <span className="mt-1 block line-clamp-2 text-[12px] text-white/85">{c.description || c.tagline}</span>
                    <span className="mt-1 flex items-center gap-1 text-[11px] text-white/80"><Users size={12} /> {c.memberCount} members</span>
                  </span>
                </button>
                <div className="absolute bottom-3 right-3">
                  {joined ? (
                    <span className="rounded-full bg-white/90 px-3 py-1 text-[12px] font-semibold text-[#2A0A1A]">Joined</span>
                  ) : pending ? (
                    <span className="rounded-full bg-white/80 px-3 py-1 text-[12px] font-semibold text-[#2A0A1A]">Pending</span>
                  ) : (
                    <button type="button" disabled={joiningId === c.id} onClick={() => void handleJoin(c.id)} className="rounded-full bg-[#FEABC5] px-4 py-1.5 text-[12px] font-bold text-[#2A0A1A]">
                      {joiningId === c.id ? "…" : "Join"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function InputButton({
  label,
  disabled,
  onSelect,
}: {
  label: string;
  disabled?: boolean;
  onSelect?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled && !onSelect}
      onClick={onSelect}
      className="w-full h-10 rounded-full border border-[#E8D8DA] dark:border-[#3A2A2E] bg-[#FAF6F4] dark:bg-[#1B1316] text-[#6B575A] dark:text-[#B9A8AC] text-[13px] font-semibold"
    >
      {label}
    </button>
  );
}