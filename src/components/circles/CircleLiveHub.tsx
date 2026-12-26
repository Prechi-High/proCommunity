import { useState } from "react";
import {
  Clock,
  HelpCircle,
  History,
  Image,
  Plus,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { useCircleLiveData, type CircleLiveTab } from "@/hooks/useCircleLiveData";
import { isUuidId } from "@/lib/circleCompat";
import { CircleActivityDashboard } from "@/components/circles/CircleActivityDashboard";
import { CircleContentThread } from "@/components/circles/CircleContentThread";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import * as circleService from "@/services/circleService";
import type { CircleActivityRow } from "@/lib/circleCompat";

type Props = {
  circleId: string;
  mode?: "member" | "creator";
  onCreateActivity?: () => void;
  onOpenActivity?: (activityId: string) => void;
  /** Inside Circle Home, which already shows membership and the feed. */
  embedded?: boolean;
  /** Bump to re-check the viewer's activity membership. */
  revision?: number;
};

function EdgeBanner(props: {
  membership: ReturnType<typeof useCircleLiveData>["membership"];
  loading: boolean;
  onJoin: () => void;
  onLeave: () => void;
  joinBusy: boolean;
}) {
  const { membership, loading, onJoin, onLeave, joinBusy } = props;
  if (loading) return null;
  if (!membership || membership.status === "left") {
    return (
      <div className="rounded-[18px] border border-dashed border-[#E8D8DA] dark:border-[#3A2A2E] p-4 text-center space-y-2">
        <p className="text-[14px] font-semibold">Join to participate</p>
        <p className="text-[12px] text-[#6B575A]">Stories, activities, and check-ins are member-only.</p>
        <button
          type="button"
          disabled={joinBusy}
          onClick={onJoin}
          className="h-10 px-5 rounded-full bg-[#2A060D] dark:bg-[#F5F3F2] text-white dark:text-[#2A060D] text-[13px] font-semibold"
        >
          {joinBusy ? "…" : "Join Circle"}
        </button>
      </div>
    );
  }
  if (membership.status === "pending") {
    return (
      <div className="rounded-[18px] bg-[#FFF8E6] dark:bg-[#2A2410] border border-[#F0D78C] p-4 text-[13px]">
        <p className="font-semibold">Request pending</p>
        <p className="text-[12px] mt-1 text-[#6B575A]">The creator will approve your join request.</p>
      </div>
    );
  }
  if (membership.role === "owner") return null;
  return (
    <button
      type="button"
      onClick={onLeave}
      className="text-[12px] font-semibold text-[#6B575A] hover:text-[#8B2942]"
    >
      Leave Circle
    </button>
  );
}

function StoriesTray({
  stories,
  onAddStory,
}: {
  stories: import("@/lib/circleCompat").CircleContentRow[];
  onAddStory: () => void;
}) {
  return (
    <section className="space-y-2" aria-label="Circle stories">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-bold flex items-center gap-1">
          <Sparkles size={16} />
          Stories
        </h3>
        <button type="button" onClick={onAddStory} className="text-[12px] font-semibold text-[#690719]">
          + Add
        </button>
      </div>
      {stories.length === 0 ? (
        <p className="text-[12px] text-[#6B575A] py-3">No active stories — share what&apos;s happening now.</p>
      ) : (
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {stories.map((s) => (
            <div
              key={s.id}
              className="min-w-[88px] h-[112px] rounded-[18px] bg-gradient-to-b from-[#F4DDD2] to-[#E5BEAD] dark:from-[#331D24] dark:to-[#1B0F13] p-2 flex flex-col justify-end border border-[#EFE2E2]/60"
            >
              <p className="text-[10px] font-semibold line-clamp-3">{s.body || "Story"}</p>
              {s.expires_at ? (
                <p className="text-[9px] opacity-70 flex items-center gap-0.5 mt-1">
                  <Clock size={10} />
                  24h
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function CircleLiveHub({
  circleId,
  mode = "member",
  onCreateActivity,
  onOpenActivity,
  embedded = false,
  revision,
}: Props) {
  const data = useCircleLiveData(circleId);
  const openCircleComposer = useUnmaskStore((s) => s.openCircleComposer);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const [tab, setTab] = useState<CircleLiveTab>("home");
  const [joinBusy, setJoinBusy] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<CircleActivityRow | null>(null);

  if (!isUuidId(circleId) || !data.enabled) return null;

  const isActiveMember = data.membership?.status === "active";
  const isCreator = mode === "creator";

  const openComposer = (
    contentType: import("@/types/unmask").CircleComposerContentType,
    activity?: CircleActivityRow,
  ) => {
    openCircleComposer({
      circleId,
      activityId: activity?.id ?? selectedActivity?.id,
      journeyId: activity?.journey_id ?? undefined,
      routineId: activity?.routine_id ?? undefined,
      productId: activity?.product_id ?? undefined,
      contentType,
    });
  };

  const handleJoin = async () => {
    setJoinBusy(true);
    try {
      const res = await circleService.joinCircle(circleId);
      if (res === "joined") useUnmaskStore.getState().joinCircle(circleId);
      await data.refresh();
    } finally {
      setJoinBusy(false);
    }
  };

  const handleLeave = async () => {
    await circleService.leaveCircle(circleId);
    useUnmaskStore.getState().toggleJoinCircle(circleId);
    await data.refresh();
  };

  const tabs: { id: CircleLiveTab; label: string; icon: typeof History }[] = [
    { id: "home", label: "Stories", icon: Image },
    { id: "activities", label: "Activities", icon: Users },
    { id: "history", label: "History", icon: History },
  ];

  return (
    <div className="space-y-4 rounded-[24px] border border-[#E8D4D6] dark:border-[#3A2830] p-4 bg-[#FFF9F5] dark:bg-[#150E10] text-[#2A060D] dark:text-[#F5F3F2]">
      {embedded ? null : (
        <EdgeBanner
          membership={data.membership}
          loading={data.loading}
          onJoin={() => void handleJoin()}
          onLeave={() => void handleLeave()}
          joinBusy={joinBusy}
        />
      )}

      {isCreator && data.pendingCount > 0 ? (
        <p className="text-[12px] font-semibold text-[#690719]">
          {data.pendingCount} join request{data.pendingCount === 1 ? "" : "s"} awaiting approval
        </p>
      ) : null}

      <div className="flex gap-1 p-1 rounded-full bg-[#F0E4E6] dark:bg-[#261C1F] border border-[#E8D4D6]/80 dark:border-[#3A2830]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`flex-1 min-h-[36px] rounded-full text-[12px] font-semibold transition-colors ${
              tab === t.id
                ? "bg-[#690719] text-[#FFF5F7] shadow-sm"
                : "text-[#5C3A42] dark:text-[#D4B8BE] hover:bg-[#FAF0F2] dark:hover:bg-[#1B1316]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {data.error ? <p className="text-[12px] text-[#8B2942]">{data.error}</p> : null}

      {tab === "home" ? (
        <div className="space-y-4">
          <StoriesTray
            stories={data.stories}
            onAddStory={() => (isActiveMember ? openComposer("story") : undefined)}
          />
          {isActiveMember ? (
            <div className={`grid gap-2 ${embedded ? "grid-cols-2" : "grid-cols-3"}`}>
              <button
                type="button"
                onClick={() => openComposer(embedded ? "experience" : "moment")}
                className="p-2 rounded-[16px] border text-[11px] font-semibold"
              >
                {embedded ? "Share experience" : "Moment"}
              </button>
              <button
                type="button"
                onClick={() => {
                  openAskModal(undefined, circleId);
                  openComposer("question");
                }}
                className="p-2 rounded-[16px] border text-[11px] font-semibold flex items-center justify-center gap-1"
              >
                <HelpCircle size={13} />
                Ask
              </button>
              {embedded ? null : (
                <button
                  type="button"
                  onClick={() => openMomentComposer("Skin update", circleId)}
                  className="p-2 rounded-[16px] border text-[11px] font-semibold"
                >
                  Studio
                </button>
              )}
            </div>
          ) : null}
          {embedded ? null : data.moments.length === 0 && data.qa.length === 0 ? (
            <p className="text-[13px] text-center text-[#6B575A] py-6">
              Circle room is quiet — be the first to post a moment or question.
            </p>
          ) : (
            <div className="space-y-2">
              {[...data.moments, ...data.qa].slice(0, 8).map((row) => (
                <article
                  key={row.id}
                  className="p-3 rounded-[16px] border border-[#EFE2E2] dark:border-[#261C1F] bg-white dark:bg-[#120C0E]"
                >
                  <p className="text-[10px] uppercase font-bold text-[#690719]">{row.type}</p>
                  <p className="text-[13px] mt-1">{row.body}</p>
                  {row.type === "question" || row.type === "experience" ? (
                    <CircleContentThread
                      contentId={row.id}
                      routineId={row.routine_id}
                      canSuggest={false}
                      canReply={isActiveMember}
                    />
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === "activities" ? (
        <div className="space-y-3">
          {isCreator ? (
            <button
              type="button"
              onClick={onCreateActivity}
              className="w-full h-10 rounded-full border border-dashed font-semibold text-[13px] flex items-center justify-center gap-1"
            >
              <Plus size={15} />
              New Activity
            </button>
          ) : null}
          {data.activeActivities.length === 0 ? (
            <p className="text-[13px] text-[#6B575A] text-center py-4">No active activities right now.</p>
          ) : (
            data.activeActivities.map((act) => (
              <div key={act.id} className="space-y-2">
                <CircleActivityDashboard
                  activity={act}
                  isCreator={isCreator}
                  revision={revision}
                  onRefresh={() => void data.refresh()}
                />
                <button
                  type="button"
                  className="text-[12px] font-semibold text-[#690719]"
                  onClick={() => (onOpenActivity ? onOpenActivity(act.id) : setSelectedActivity(act))}
                >
                  {onOpenActivity ? "View activity" : "Open dashboard"}
                </button>
              </div>
            ))
          )}
        </div>
      ) : null}

      {tab === "history" ? (
        <div className="space-y-4">
          <div>
            <h3 className="text-[14px] font-bold flex items-center gap-1 mb-2">
              <Star size={15} />
              Featured
            </h3>
            {data.showcase.length === 0 ? (
              <p className="text-[12px] text-[#6B575A]">No featured activities yet.</p>
            ) : (
              data.showcase.map((a) => (
                <div key={a.id} className="py-2 border-b border-[#EFE2E2] dark:border-[#261C1F] last:border-0">
                  <p className="font-semibold text-[13px]">{a.title}</p>
                  <p className="text-[11px] text-[#6B575A]">{a.type}</p>
                  {isCreator ? (
                    <button
                      type="button"
                      className="text-[11px] text-[#690719] mt-1"
                      onClick={() =>
                        void circleService.featureCircleActivity(circleId, a.id, 0, false).then(() =>
                          data.refresh(),
                        )
                      }
                    >
                      Unfeature
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>
          <div>
            <h3 className="text-[14px] font-bold mb-2">Past activities</h3>
            {data.history.length === 0 ? (
              <p className="text-[12px] text-[#6B575A]">History will appear when activities complete.</p>
            ) : (
              data.history.map((h) => (
                <div key={h.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold">{h.title}</p>
                    <p className="text-[11px] text-[#6B575A]">{h.status}</p>
                  </div>
                  {isCreator ? (
                    <button
                      type="button"
                      className="text-[11px] font-semibold text-[#690719]"
                      onClick={() =>
                        void circleService
                          .featureCircleActivity(circleId, h.id, data.showcase.length)
                          .then(() => data.refresh())
                      }
                    >
                      Feature
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}