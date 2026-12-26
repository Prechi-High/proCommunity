import { useCallback, useEffect, useState } from "react";
import { CircleActivityDashboard } from "@/components/circles/CircleActivityDashboard";
import { ContentList, Stats, dateRange, programDay, useProfiles } from "@/components/circles/circleDetailUi";
import { Chip, ErrorNote, FlowScreen, Skeleton, card, muted, secondaryButton } from "@/components/routine/routineUi";
import { getCircleActivities } from "@/services/circleService";
import {
  getCircleActivityDetail,
  listCircleMoments,
  type CircleActivityDetailData,
  type CircleMoment,
} from "@/services/circleProgramService";
import { routineErrorMessage } from "@/services/routineLifecycleService";
import type { CircleActivityRow } from "@/lib/circleCompat";

type Tab = "overview" | "participants" | "updates" | "community";

type Props = {
  circleId: string;
  activityId: string;
  canManage: boolean;
  /** Changes when the member posts, so the lists reload. */
  refreshKey: number;
  onClose: () => void;
  onMoment: (activityId: string) => void;
  onPost: (type: "question" | "experience", activityId: string) => void;
};

export function CircleActivityDetail({ circleId, activityId, canManage, refreshKey, onClose, onMoment, onPost }: Props) {
  const [tab, setTab] = useState<Tab>("overview");
  const [activity, setActivity] = useState<CircleActivityRow | null>(null);
  const [detail, setDetail] = useState<CircleActivityDetailData | null>(null);
  const [moments, setMoments] = useState<CircleMoment[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [rows, nextDetail, momentRows] = await Promise.all([
        getCircleActivities(circleId),
        getCircleActivityDetail(activityId),
        listCircleMoments(circleId, 60),
      ]);
      const row = rows.find((item) => item.id === activityId) ?? null;
      if (!row) {
        setError("This activity is not available.");
        return;
      }
      setActivity(row);
      setDetail(nextDetail);
      setMoments(momentRows.filter((moment) => moment.activity_id === activityId));
    } catch (err) {
      setError(routineErrorMessage(err, "This activity is only open to Circle members."));
    }
  }, [circleId, activityId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const nameOf = useProfiles([
    ...(detail?.people ?? []).map((p) => p.userId),
    ...(detail?.updates ?? []).map((u) => u.userId),
    ...(detail?.content ?? []).map((c) => c.authorId),
  ]);

  const total =
    activity?.start_at && activity.end_at
      ? Math.max(1, Math.round((Date.parse(activity.end_at) - Date.parse(activity.start_at)) / 86400000))
      : null;
  const day = activity ? programDay(activity.start_at ?? null, total) : null;

  return (
    <FlowScreen title={activity?.title ?? "Activity"} onClose={onClose}>
      {error ? <ErrorNote message={error} onRetry={() => void load()} /> : null}
      {!activity || !detail ? (
        error ? null : <Skeleton className="h-40" />
      ) : (
        <>
          <p className={`text-[12px] ${muted}`}>
            {[
              day ? (total ? `Day ${day} of ${total}` : `Day ${day}`) : null,
              dateRange(activity.start_at ?? null, activity.end_at ?? null),
              `${detail.participants} joined`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="flex gap-2 overflow-x-auto" role="tablist">
            {(["overview", "participants", "updates", "community"] as Tab[]).map((item) => (
              <Chip key={item} selected={tab === item} onClick={() => setTab(item)}>
                {item[0].toUpperCase() + item.slice(1)}
              </Chip>
            ))}
          </div>

          {tab === "overview" ? (
            <>
              <Stats
                items={[
                  ["Joined", detail.participants],
                  ["Checked in today", detail.checkedInToday],
                  ["Check-ins", detail.checkins],
                  ["Completed", detail.completed],
                ]}
              />
              <CircleActivityDashboard activity={activity} isCreator={canManage} joined={detail.joined} onRefresh={() => void load()} />
            </>
          ) : null}

          {tab === "participants" ? (
            detail.people.length ? (
              <ul className="space-y-2">
                {detail.people.map((person) => (
                  <li key={person.userId} className={`${card} flex items-center justify-between gap-3 py-3`}>
                    <span className="truncate text-[14px] font-semibold">{nameOf(person.userId)}</span>
                    <span className={`shrink-0 text-[12px] ${muted}`}>
                      {person.checkins} check-in{person.checkins === 1 ? "" : "s"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={`text-[13px] ${muted}`}>No one has joined yet.</p>
            )
          ) : null}

          {tab === "updates" ? (
            detail.updates.length ? (
              detail.updates.map((update) => (
                <article key={update.id} className={card}>
                  <p className={`text-[11px] font-semibold ${muted}`}>
                    {nameOf(update.userId)} · {update.date}
                  </p>
                  <p className="mt-1 text-[14px]">{update.note}</p>
                </article>
              ))
            ) : (
              <p className={`text-[13px] ${muted}`}>Nothing happening yet.</p>
            )
          ) : null}

          {tab === "community" ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                <button type="button" onClick={() => onMoment(activity.id)} className={secondaryButton}>
                  Moment
                </button>
                <button type="button" onClick={() => onPost("question", activity.id)} className={secondaryButton}>
                  Ask
                </button>
                <button type="button" onClick={() => onPost("experience", activity.id)} className={secondaryButton}>
                  Experience
                </button>
              </div>
              {moments.map((moment) => (
                <article key={moment.id} className={card}>
                  <p className="text-[12px] font-semibold">{moment.authorName}</p>
                  <p className="text-[14px]">{moment.body}</p>
                  {moment.media[0]?.media_type === "image" ? (
                    <img src={moment.media[0].url} alt="" loading="lazy" className="mt-2 max-h-56 w-full rounded-xl object-cover" />
                  ) : null}
                </article>
              ))}
              <ContentList items={detail.content} nameOf={nameOf} empty={moments.length ? "" : "Nothing happening yet."} />
            </>
          ) : null}
        </>
      )}
    </FlowScreen>
  );
}
