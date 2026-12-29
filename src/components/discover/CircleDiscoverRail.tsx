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
            Circles to join
          </h2>
          <p className="text-[13px] text-[#6B575A] dark:text-[#B9A8AC] mt-0.5">
            Live communities around routines, journeys, and product tests.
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
          {[...circles]
            .filter((c) => !joinedIds.has(c.id))
            .sort((a, b) => {
              const score = (c: typeof a) => {
                const topic = `${c.topic} ${c.tagline ?? ""} ${c.description}`.toLowerCase();
                const match = topic.includes("glow") || topic.includes("skin") ? 3 : 0;
                return match + Math.log10((c.memberCount || 1) + 1);
              };
              return score(b) - score(a);
            })
            .map((c) => {
            const joined = joinedIds.has(c.id);
            const pending = pendingIds.has(c.id);
            return (
              <article
                key={c.id}
                className="min-w-[260px] max-w-[260px] rounded-[22px] overflow-hidden border border-[#EFE2E2] dark:border-[#261C1F] bg-white dark:bg-[#120C0E] shadow-sm"
              >
                <button
                  type="button"
                  className="w-full text-left"
                  onClick={() => onSelectCircle(c.id)}
                >
                  <CircleBackgroundMedia
                    circleId={c.id}
                    mode="discover"
                    fallbackImage={c.avatarImage || c.coverImage}
                    className="h-[100px] w-full"
                  />
                  <div className="p-3.5 space-y-1.5">
                    <p className="font-semibold text-[15px] text-[#22070B] dark:text-[#F5F3F2] line-clamp-1">
                      {c.name}
                    </p>
                    <p className="text-[12px] text-[#6B575A] dark:text-[#B9A8AC] line-clamp-2">
                      {c.description || c.tagline}
                    </p>
                    <div className="flex items-center gap-1 text-[11px] text-[#6B575A] pt-1">
                      <Users size={12} />
                      <span>{c.memberCount} members</span>
                    </div>
                  </div>
                </button>
                <div className="px-3.5 pb-3.5">
                  {joined ? (
                    <InputButton label="Joined" disabled onSelect={() => onSelectCircle(c.id)} />
                  ) : pending ? (
                    <InputButton label="Request pending" disabled />
                  ) : (
                    <button
                      type="button"
                      disabled={joiningId === c.id}
                      onClick={() => void handleJoin(c.id)}
                      className="w-full h-10 rounded-full bg-[#2A060D] dark:bg-[#F5F3F2] text-[#F5F3F2] dark:text-[#2A060D] text-[13px] font-semibold disabled:opacity-60"
                    >
                      {joiningId === c.id ? "Joining…" : "Join Circle"}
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
