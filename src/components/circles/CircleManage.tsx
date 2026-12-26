import { useCallback, useEffect, useState } from "react";
import { ActivityForm, JourneyForm, RoutineProgramForm } from "@/components/circles/CircleProgramForms";
import { CircleMomentComposer } from "@/components/circles/CircleMomentComposer";
import { CircleSettings } from "@/components/circles/CircleSettings";
import { dateRange } from "@/components/circles/circleDetailUi";
import {
  Chip,
  Empty,
  ErrorNote,
  FlowScreen,
  Skeleton,
  card,
  field,
  muted,
  secondaryButton,
} from "@/components/routine/routineUi";
import {
  getCircleAnalytics,
  getCircleAudience,
  getCircleIdentity,
  getCircleMembers,
  getCircleProgramSummaries,
  listCircleJourneys,
  listCircleRoutines,
  setCircleMemberRole,
  setCircleMemberStatus,
  setProgramStatus,
  type CircleIdentity,
  type CircleJourneyProgram,
  type CircleRoutineProgram,
  type ProgramSummaries,
  type ProgramSummary,
} from "@/services/circleProgramService";
import { approveCircleJoinRequest, getCircleActivities, setCircleActivityStatus } from "@/services/circleService";
import { routineErrorMessage } from "@/services/routineLifecycleService";
import type { CircleActivityRow } from "@/lib/circleCompat";
import { useCircleViewStore, type ManageTab as Tab } from "@/store/useCircleViewStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";

type Form = "journey" | "routine" | "activity" | "moment" | null;
type Filter = "all" | "journeys" | "routines" | "products" | "events";

type Audience = Awaited<ReturnType<typeof getCircleAudience>>;
type Members = Awaited<ReturnType<typeof getCircleMembers>>;

const RANGES = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "All", days: 0 },
];

const METRICS: Array<[string, string]> = [
  ["members", "Members"],
  ["joinedInRange", "Joined"],
  ["activeActivities", "Active activities"],
  ["activityJoins", "Activity sign-ups"],
  ["checkins", "Check-ins"],
  ["journeys", "Open journeys"],
  ["journeyParticipants", "Journey participants"],
  ["moments", "Moments"],
  ["questions", "Questions"],
  ["experiences", "Experiences"],
];

type Item = {
  key: string;
  title: string;
  kind: Exclude<Filter, "all">;
  status: string;
  dates: string | null;
  summary?: ProgramSummary;
  detail?: { kind: "journey" | "activity"; id: string };
  setStatus: (status: "active" | "paused" | "ended" | "archived") => Promise<void>;
  actions: Array<{ label: string; status: "active" | "paused" | "ended" | "archived" }>;
};

function programActions(status: string): Item["actions"] {
  if (status === "draft" || status === "scheduled") return [{ label: "Publish now", status: "active" }, { label: "Archive", status: "archived" }];
  if (status === "active") return [{ label: "Pause", status: "paused" }, { label: "End", status: "ended" }];
  if (status === "paused") return [{ label: "Resume", status: "active" }, { label: "End", status: "ended" }];
  if (status === "ended") return [{ label: "Archive", status: "archived" }];
  return [];
}

function activityActions(status: string): Item["actions"] {
  if (status === "draft" || status === "scheduled") return [{ label: "Publish now", status: "active" }, { label: "Archive", status: "archived" }];
  if (status === "active") return [{ label: "End", status: "ended" }];
  if (status === "completed" || status === "closed") return [{ label: "Archive", status: "archived" }];
  return [];
}

export function CircleManage({ circleId, tab, onClose }: { circleId: string; tab: Tab; onClose: () => void }) {
  const profileId = useUnmaskStore((s) => s.profile.id);
  const openView = useCircleViewStore((s) => s.open);
  const replaceView = useCircleViewStore((s) => s.replace);
  const setTab = (next: Tab) => replaceView({ kind: "manage", tab: next });
  const [summaries, setSummaries] = useState<ProgramSummaries | null>(null);
  const [confirmRole, setConfirmRole] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(null);
  const [circle, setCircle] = useState<CircleIdentity | null>(null);
  const [range, setRange] = useState(30);
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [journeys, setJourneys] = useState<CircleJourneyProgram[]>([]);
  const [routines, setRoutines] = useState<CircleRoutineProgram[]>([]);
  const [activities, setActivities] = useState<CircleActivityRow[]>([]);
  const [members, setMembers] = useState<Members>([]);
  const [audience, setAudience] = useState<Audience | null>(null);
  const [search, setSearch] = useState("");
  const [memberFilter, setMemberFilter] = useState<"all" | "active" | "pending" | "new" | "top">("all");
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [identity, journeyRows, routineRows, activityRows, audienceRow, summaryRow] = await Promise.all([
        getCircleIdentity(circleId),
        listCircleJourneys(circleId),
        listCircleRoutines(circleId),
        getCircleActivities(circleId),
        getCircleAudience(circleId),
        getCircleProgramSummaries(circleId),
      ]);
      setSummaries(summaryRow);
      setCircle(identity);
      setJourneys(journeyRows);
      setRoutines(routineRows);
      setActivities(activityRows);
      setAudience(audienceRow);
    } catch (err) {
      setError(routineErrorMessage(err, "Could not load Circle management."));
    } finally {
      setLoading(false);
    }
  }, [circleId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let stale = false;
    setStats(null);
    getCircleAnalytics(circleId, range)
      .then((next) => {
        if (!stale) setStats(next);
      })
      .catch((err) => {
        if (!stale) setError(routineErrorMessage(err, "Could not load analytics."));
      });
    return () => {
      stale = true;
    };
  }, [circleId, range, form]);

  const loadMembers = useCallback(async () => {
    try {
      setMembers(await getCircleMembers(circleId, search));
    } catch (err) {
      setError(routineErrorMessage(err, "Could not load members."));
    }
  }, [circleId, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadMembers(), 250);
    return () => window.clearTimeout(timer);
  }, [loadMembers]);

  const run = async (action: () => Promise<unknown>, after: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await after();
    } catch (err) {
      setError(routineErrorMessage(err, "That change did not save."));
    } finally {
      setBusy(false);
    }
  };

  const saved = () => {
    setForm(null);
    setTab("activities");
    void load();
  };

  if (form === "journey") return <JourneyForm circleId={circleId} routines={routines} onClose={() => setForm(null)} onSaved={saved} />;
  if (form === "routine") return <RoutineProgramForm circleId={circleId} onClose={() => setForm(null)} onSaved={saved} />;
  if (form === "activity") return <ActivityForm circleId={circleId} onClose={() => setForm(null)} onSaved={saved} />;
  if (form === "moment") {
    return <CircleMomentComposer circleId={circleId} onClose={() => setForm(null)} onPublished={() => setForm(null)} />;
  }

  const items: Item[] = [
    ...journeys.map((journey) => ({
      key: `journey-${journey.id}`,
      title: journey.title,
      kind: "journeys" as const,
      status: journey.status,
      dates: dateRange(journey.start_at, journey.end_at),
      summary: summaries?.journeys[journey.id],
      detail: { kind: "journey" as const, id: journey.id },
      setStatus: (status: Item["actions"][number]["status"]) => setProgramStatus("circle_journeys", journey.id, status),
      actions: programActions(journey.status),
    })),
    ...routines.map((routine) => ({
      key: `routine-${routine.id}`,
      title: routine.name,
      kind: "routines" as const,
      status: routine.status,
      dates: routine.duration_days ? `${routine.duration_days} days` : null,
      summary: summaries?.routines[routine.id],
      setStatus: (status: Item["actions"][number]["status"]) => setProgramStatus("circle_routines", routine.id, status),
      actions: programActions(routine.status),
    })),
    ...activities.map((activity) => ({
      key: `activity-${activity.id}`,
      title: activity.title,
      kind: (activity.type === "product" ? "products" : activity.type === "event" ? "events" : activity.type === "routine" ? "routines" : "journeys") as Item["kind"],
      status: activity.status,
      dates: dateRange(activity.start_at ?? null, activity.end_at ?? null),
      summary: summaries?.activities[activity.id],
      detail: { kind: "activity" as const, id: activity.id },
      setStatus: (status: Item["actions"][number]["status"]) =>
        setCircleActivityStatus(activity.id, status === "ended" ? "completed" : status === "paused" ? "closed" : status),
      actions: activityActions(activity.status),
    })),
  ].filter((item) => filter === "all" || item.kind === filter);

  const weekAgo = Date.now() - 7 * 86400000;
  const shownMembers = members
    .filter((member) => {
      if (memberFilter === "active" || memberFilter === "pending") return member.status === memberFilter;
      if (memberFilter === "new") return Boolean(member.joined_at && Date.parse(member.joined_at) >= weekAgo);
      return true;
    })
    .sort((a, b) => (memberFilter === "top" ? b.checkin_count - a.checkin_count : 0));

  const isOwner = circle?.owner_id === profileId;

  return (
    <FlowScreen title={circle ? `Manage ${circle.name}` : "Manage Circle"} onClose={onClose}>
      <div className="flex gap-2 overflow-x-auto" role="tablist">
        {(["overview", "activities", "members", "insights", ...(isOwner ? ["settings"] : [])] as Tab[]).map((item) => (
          <Chip key={item} selected={tab === item} onClick={() => setTab(item)}>
            {item[0].toUpperCase() + item.slice(1)}
          </Chip>
        ))}
      </div>
      {error ? <ErrorNote message={error} onRetry={() => void load()} /> : null}
      {loading ? (
        <>
          <Skeleton />
          <Skeleton />
        </>
      ) : null}

      {!loading && tab === "overview" ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["journey", "New Journey"],
                ["routine", "New Routine"],
                ["activity", "New Activity"],
                ["moment", "New Moment"],
              ] as Array<[Exclude<Form, null>, string]>
            ).map(([key, label]) => (
              <button key={key} type="button" onClick={() => setForm(key)} className={secondaryButton}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {RANGES.map((item) => (
              <Chip key={item.label} selected={range === item.days} onClick={() => setRange(item.days)}>
                {item.label}
              </Chip>
            ))}
          </div>
          {stats ? (
            <dl className="grid grid-cols-2 gap-2">
              {METRICS.map(([key, label]) => (
                <div key={key} className={card}>
                  <dt className={`text-[12px] ${muted}`}>{label}</dt>
                  <dd className="text-[22px] font-bold tabular-nums">{stats[key] ?? 0}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <Skeleton />
          )}
        </>
      ) : null}

      {!loading && tab === "activities" ? (
        <>
          <div className="flex gap-2 overflow-x-auto">
            {(["all", "journeys", "routines", "products", "events"] as Filter[]).map((item) => (
              <Chip key={item} selected={filter === item} onClick={() => setFilter(item)}>
                {item === "products" ? "Product tests" : item[0].toUpperCase() + item.slice(1)}
              </Chip>
            ))}
          </div>
          {items.length === 0 ? <Empty title="Nothing here yet." /> : null}
          {items.map((item) => (
            <article key={item.key} className={`${card} space-y-2`}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-[14px] font-bold">{item.title}</p>
                <span className="shrink-0 rounded-full bg-[#FBE9EE] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#B0194A] dark:bg-[#211216]">
                  {item.status}
                </span>
              </div>
              <p className={`text-[12px] ${muted}`}>
                {[
                  item.summary ? `${item.summary.participants} participating` : null,
                  item.summary ? `${item.summary.checkedInToday} checked in today` : null,
                  item.dates,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <div className="flex flex-wrap gap-2">
                {item.detail ? (
                  <Chip selected onClick={() => openView(circleId, item.detail!)}>
                    Open
                  </Chip>
                ) : null}
                {item.actions.map((action) => (
                  <Chip key={action.label} selected={false} onClick={() => !busy && void run(() => item.setStatus(action.status), load)}>
                    {action.label}
                  </Chip>
                ))}
              </div>
            </article>
          ))}
        </>
      ) : null}

      {!loading && tab === "members" ? (
        <>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search members" aria-label="Search members" className={field} />
          <div className="flex gap-2 overflow-x-auto">
            {(["all", "active", "pending", "new", "top"] as const).map((item) => (
              <Chip key={item} selected={memberFilter === item} onClick={() => setMemberFilter(item)}>
                {item[0].toUpperCase() + item.slice(1)}
              </Chip>
            ))}
          </div>
          {shownMembers.length === 0 ? <Empty title="No members match." /> : null}
          {shownMembers.map((member) => (
            <article key={member.user_id} className={`${card} space-y-2`}>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">{member.display_name}</p>
                  <p className={`text-[12px] ${muted}`}>
                    <span className="capitalize">{member.role}</span> · <span className="capitalize">{member.status}</span> · {member.checkin_count} check-in
                    {member.checkin_count === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
              {confirmRole === member.user_id ? (
                <p className={`text-[12px] ${muted}`}>Moderators can manage journeys, activities and members. Only you can change Circle settings.</p>
              ) : null}
              {member.role !== "owner" && member.user_id !== profileId && (isOwner || member.role !== "moderator") ? (
                <div className="flex flex-wrap gap-2">
                  {member.status === "pending" ? (
                    <>
                      <Chip selected onClick={() => !busy && void run(() => approveCircleJoinRequest(circleId, member.user_id, true), loadMembers)}>
                        Approve
                      </Chip>
                      <Chip selected={false} onClick={() => !busy && void run(() => approveCircleJoinRequest(circleId, member.user_id, false), loadMembers)}>
                        Decline
                      </Chip>
                    </>
                  ) : (
                    <>
                      {isOwner && member.status === "active" ? (
                        <Chip
                          selected={confirmRole === member.user_id}
                          onClick={() => {
                            if (busy) return;
                            if (member.role === "member" && confirmRole !== member.user_id) {
                              setConfirmRole(member.user_id);
                              return;
                            }
                            setConfirmRole(null);
                            void run(() => setCircleMemberRole(circleId, member.user_id, member.role === "moderator" ? "member" : "moderator"), loadMembers);
                          }}
                        >
                          {member.role === "moderator" ? "Remove moderator" : confirmRole === member.user_id ? "Confirm moderator" : "Make moderator"}
                        </Chip>
                      ) : null}
                      <Chip selected={false} onClick={() => !busy && void run(() => setCircleMemberStatus(circleId, member.user_id, "removed"), loadMembers)}>
                        Remove
                      </Chip>
                      <Chip selected={false} onClick={() => !busy && void run(() => setCircleMemberStatus(circleId, member.user_id, "blocked"), loadMembers)}>
                        Block
                      </Chip>
                    </>
                  )}
                </div>
              ) : null}
            </article>
          ))}
        </>
      ) : null}

      {!loading && tab === "insights" && audience ? (
        audience.memberCount < audience.minimumMembers ? (
          <Empty title={`Audience breakdowns appear once a Circle has ${audience.minimumMembers} members, so no one can be picked out.`} />
        ) : (
          <>
            <section className={`${card} space-y-2`}>
              <h3 className="text-[15px] font-bold">Skin types</h3>
              {audience.skinTypes.map((row) => (
                <p key={row.skinType} className="flex justify-between text-[13px]">
                  <span className="capitalize">{row.skinType}</span>
                  <span className="tabular-nums">{row.percent}%</span>
                </p>
              ))}
            </section>
            <section className={`${card} space-y-2`}>
              <h3 className="text-[15px] font-bold">Popular products</h3>
              {audience.popularProducts.length === 0 ? <p className={`text-[13px] ${muted}`}>No product is shared by enough members yet.</p> : null}
              {audience.popularProducts.map((row) => (
                <p key={row.productId} className="flex justify-between gap-3 text-[13px]">
                  <span className="truncate">
                    {row.brand} {row.name}
                  </span>
                  <span className="shrink-0 tabular-nums">{row.members} members</span>
                </p>
              ))}
            </section>
          </>
        )
      ) : null}

      {!loading && tab === "settings" && circle && isOwner ? <CircleSettings circle={circle} onSaved={load} /> : null}
      {!loading && tab === "settings" && circle && !isOwner ? <p className={`text-[13px] ${muted}`}>Only the Circle owner can change settings.</p> : null}
    </FlowScreen>
  );
}
