import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Camera, CheckCircle2, ChevronRight, Flag, FlaskConical, Layers, MessageCircle, MoreHorizontal, PieChart, Users } from "lucide-react";
import { ActivityForm, JourneyForm, RoutineProgramForm } from "@/components/circles/CircleProgramForms";
import { CircleMomentComposer } from "@/components/circles/CircleMomentComposer";
import { CircleSettings } from "@/components/circles/CircleSettings";
import { dateRange, useSignedMedia } from "@/components/circles/circleDetailUi";
import { Empty, ErrorNote, FlowScreen, Skeleton, card, muted } from "@/components/routine/routineUi";

const manageCard = card;
const manageMuted = muted;
const managePrimary = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#E22C69] text-[14px] font-semibold text-white disabled:opacity-45";
import {
  getCircleAnalytics,
  getCircleAnalyticsSeries,
  getCircleAudience,
  getCircleIdentity,
  getCircleMembers,
  getCircleProgramSummaries,
  listCircleJourneys,
  listCircleRoutines,
  setCircleMemberRole,
  setCircleMemberStatus,
  setProgramStatus,
  type CircleAnalyticsPoint,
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

type Form = "pick" | "journey" | "routine" | "activity" | "moment" | null;
type Filter = "all" | "journeys" | "routines" | "products";
type Panel = "dashboard" | "analytics";

type Audience = Awaited<ReturnType<typeof getCircleAudience>>;
type Members = Awaited<ReturnType<typeof getCircleMembers>>;

const RANGES = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "All", days: 0 },
];

type Item = {
  key: string;
  title: string;
  kind: Filter;
  status: string;
  dates: string | null;
  summary?: ProgramSummary;
  detail?: { kind: "journey" | "activity"; id: string };
  cover?: string | null;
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

function CoverThumb({ path, title }: { path?: string | null; title: string }) {
  const url = useSignedMedia(path);
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#FBE9EE] text-[13px] font-bold text-[#B0194A]">
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : title.charAt(0)}
    </span>
  );
}

function Chart({ points }: { points: CircleAnalyticsPoint[] }) {
  const width = 320;
  const height = 120;
  const max = Math.max(1, ...points.map((point) => Math.max(point.members, point.checkins)));
  const path = (key: "members" | "checkins") =>
    points
      .map((point, index) => {
        const x = points.length <= 1 ? 0 : (index / (points.length - 1)) * width;
        const y = height - (point[key] / max) * (height - 8) - 4;
        return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  if (points.length === 0) return <p className={`text-[13px] ${manageMuted}`}>No days in this range yet.</p>;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-32 w-full" role="img" aria-label="New members and check-ins over time">
      <path d={`${path("checkins")} L${width} ${height} L0 ${height} Z`} fill="rgba(255,79,160,0.18)" stroke="none" />
      <path d={path("checkins")} fill="none" stroke="#FF4FA0" strokeWidth="2.5" />
      <path d={path("members")} fill="none" stroke="#FFC7DC" strokeWidth="2" />
    </svg>
  );
}

function Donut({ rows, members }: { rows: Array<{ skinType: string; percent: number }>; members: number }) {
  const colors = ["#7C3AED", "#E22C69", "#FF4FA0", "#F08A24", "#C45C7A", "#F4A0C0"];
  let cursor = 0;
  const stops = rows.map((row, index) => {
    const start = cursor;
    cursor += row.percent;
    return `${colors[index % colors.length]} ${start}% ${cursor}%`;
  });
  return (
    <div className="flex items-center gap-4">
      <div className="relative h-28 w-28 shrink-0">
        <div
          className="h-28 w-28 rounded-full"
          style={{ background: stops.length ? `conic-gradient(${stops.join(", ")})` : "#F4EEEE" }}
          aria-hidden
        />
        <div className="absolute inset-[18px] flex flex-col items-center justify-center rounded-full bg-white text-center">
          <span className="text-[16px] font-bold tabular-nums">{members}</span>
          <span className="text-[10px] text-[#6B575A]">Members</span>
        </div>
      </div>
      <ul className="space-y-1 text-[13px]">
        {rows.map((row, index) => (
          <li key={row.skinType} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[index % colors.length] }} />
            <span className="capitalize">{row.skinType}</span>
            <span className="tabular-nums text-[#6B575A]">{row.percent}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CircleManage({
  circleId,
  tab,
  startForm,
  onClose,
}: {
  circleId: string;
  tab: Tab;
  startForm?: Form;
  onClose: () => void;
}) {
  const profileId = useUnmaskStore((s) => s.profile.id);
  const openView = useCircleViewStore((s) => s.open);
  const replaceView = useCircleViewStore((s) => s.replace);
  const setTab = (next: Tab) => replaceView({ kind: "manage", tab: next });
  const [panel, setPanel] = useState<Panel>("dashboard");
  const [summaries, setSummaries] = useState<ProgramSummaries | null>(null);
  const [confirmRole, setConfirmRole] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(startForm ?? null);
  const [circle, setCircle] = useState<CircleIdentity | null>(null);
  const [range, setRange] = useState(30);
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [today, setToday] = useState<Record<string, number> | null>(null);
  const [series, setSeries] = useState<CircleAnalyticsPoint[]>([]);
  const [journeys, setJourneys] = useState<CircleJourneyProgram[]>([]);
  const [routines, setRoutines] = useState<CircleRoutineProgram[]>([]);
  const [activities, setActivities] = useState<CircleActivityRow[]>([]);
  const [members, setMembers] = useState<Members>([]);
  const [audience, setAudience] = useState<Audience | null>(null);
  const [search, setSearch] = useState("");
  const [memberFilter, setMemberFilter] = useState<"all" | "active" | "new" | "top">("all");
  const [filter, setFilter] = useState<Filter>("all");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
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
    Promise.all([getCircleAnalytics(circleId, range), getCircleAnalytics(circleId, 1), getCircleAnalyticsSeries(circleId, range)])
      .then(([next, day, points]) => {
        if (stale) return;
        setStats(next);
        setToday(day);
        setSeries(points);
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

  const items: Item[] = [
    ...journeys.map((journey) => ({
      key: `journey-${journey.id}`,
      title: journey.title,
      kind: "journeys" as const,
      status: journey.status,
      dates: dateRange(journey.start_at, journey.end_at),
      summary: summaries?.journeys[journey.id],
      detail: { kind: "journey" as const, id: journey.id },
      cover: journey.cover_path,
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
      cover: routine.cover_path,
    })),
    ...activities
      .filter((activity) => activity.type === "product")
      .map((activity) => ({
        key: `activity-${activity.id}`,
        title: activity.title,
        kind: "products" as const,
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
      if (memberFilter === "active") return member.status === "active";
      if (memberFilter === "new") return Boolean(member.joined_at && Date.parse(member.joined_at) >= weekAgo);
      return true;
    })
    .sort((a, b) => (memberFilter === "top" ? b.checkin_count - a.checkin_count : 0));

  const isOwner = circle?.owner_id === profileId;
  const participation =
    stats && stats.members > 0 ? Math.round((stats.journeyParticipants / stats.members) * 100) : 0;
  const topActivities = useMemo(
    () =>
      [
        ...journeys.map((journey) => ({
          id: journey.id,
          title: journey.title,
          count: summaries?.journeys[journey.id]?.participants ?? 0,
          unit: "joined",
          open: () => openView(circleId, { kind: "journey", id: journey.id }),
        })),
        ...routines.map((routine) => ({
          id: routine.id,
          title: routine.name,
          count: summaries?.routines[routine.id]?.participants ?? 0,
          unit: "tracking",
          open: () => setTab("activities"),
        })),
      ]
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
    [journeys, routines, summaries, circleId, openView],
  );

  const title =
    form === "pick"
      ? "Create Activity"
      : panel === "analytics" && tab === "overview"
        ? "Circle Analytics"
        : tab === "insights"
          ? "Audience Insights"
            : tab === "activities"
            ? "Activities (Manage)"
            : tab === "members"
              ? "Members"
              : tab === "settings"
                ? "Circle Settings"
                : circle?.name ?? "Manage Circle";

  if (form === "journey") return <JourneyForm circleId={circleId} routines={routines} onClose={() => setForm(null)} onSaved={saved} />;
  if (form === "routine") return <RoutineProgramForm circleId={circleId} onClose={() => setForm(null)} onSaved={saved} />;
  if (form === "activity") return <ActivityForm circleId={circleId} onClose={() => setForm(null)} onSaved={saved} />;
  if (form === "moment") {
    return <CircleMomentComposer circleId={circleId} onClose={() => setForm(null)} onPublished={() => setForm(null)} />;
  }

  return (
    <FlowScreen
      tone="sheet"
      title={title}
      onClose={onClose}
      onBack={form ? () => setForm(null) : panel === "analytics" ? () => setPanel("dashboard") : onClose}
    >
      {error ? <ErrorNote message={error} onRetry={() => void load()} /> : null}
      {loading ? (
        <>
          <Skeleton />
          <Skeleton />
        </>
      ) : null}

      {form === "pick" ? (
        <div className="space-y-3">
          <p className={`text-[13px] ${manageMuted}`}>Add new content or a program for your Circle.</p>
          {(
            [
              ["journey", "Create Journey", "A goal-based program"],
              ["routine", "Create Routine", "A step-by-step routine"],
              ["moment", "Create Moment", "Share a post, update, or experience"],
              ["activity", "Product Test", "Run a community product trial and collect feedback"],
            ] as Array<[Exclude<Form, null | "pick">, string, string]>
          ).map(([key, label, copy]) => (
            <button key={key} type="button" onClick={() => setForm(key)} className={`${manageCard} flex w-full items-center gap-3 text-left`}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FBE9EE] text-[#E22C69]">
                {key === "journey" ? <Flag size={18} /> : key === "routine" ? <Layers size={18} /> : key === "moment" ? <Camera size={18} /> : <FlaskConical size={18} />}
              </span>
              <span>
                <span className="block text-[15px] font-bold">{label}</span>
                <span className={`block text-[12px] ${manageMuted}`}>{copy}</span>
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {!loading && !form && tab === "overview" && panel === "dashboard" ? (
        <>
          <p className="text-[18px] font-bold">Circle Dashboard</p>
          <p className={`text-[13px] ${manageMuted}`}>Your Circle at a glance.</p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                [BarChart3, "Analytics", "Growth, participation and trends", () => setPanel("analytics")],
                [Layers, "Activities", "Journeys, routines and tests", () => setTab("activities")],
                [Users, "Members", `${stats?.members ?? circle?.member_count ?? 0} members and insights`, () => setTab("members")],
                [PieChart, "Audience Insights", "Skin types, popular products and more", () => setTab("insights")],
              ] as Array<[typeof BarChart3, string, string, () => void]>
            ).map(([Icon, label, copy, open]) => (
              <button key={label} type="button" onClick={open} className={`${manageCard} min-h-[118px] text-left`}>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBE9EE] text-[#E22C69]">
                  <Icon size={24} />
                </span>
                <span className="mt-2 block text-[14px] font-bold">{label}</span>
                <span className={`mt-1 block text-[12px] ${manageMuted}`}>{copy}</span>
              </button>
            ))}
          </div>
          <section className={`${manageCard} space-y-3`}>
            <h3 className="text-[15px] font-bold">Recent Activity</h3>
            {(
              [
                [`+${today?.joinedInRange ?? 0} new members today`, 0],
                [`${today?.checkins ?? 0} check-ins today`, 1],
                [`${today?.questions ?? 0} new questions today`, 2],
              ] as Array<[string, number]>
            ).map(([label, index]) => {
              const face = members[index];
              return (
                <p key={label} className="flex items-center gap-3 text-[13px]">
                  <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#FBE9EE] text-[12px] font-bold text-[#B0194A]">
                    {face?.avatar_url ? <img src={face.avatar_url} alt="" className="h-full w-full object-cover" /> : (face?.display_name ?? "C").charAt(0)}
                  </span>
                  <span className="flex-1">{label}</span>
                  <ChevronRight size={16} className="text-[#B0194A]" />
                </p>
              );
            })}
          </section>
        </>
      ) : null}

      {!loading && !form && tab === "overview" && panel === "analytics" ? (
        <>
          <div className="flex gap-2">
            {RANGES.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setRange(item.days)}
                className={`h-9 rounded-full px-3 text-[12px] font-semibold ${range === item.days ? "bg-[#FFC7DC] text-[#2A0A1A]" : "bg-[#F7EFF1] text-[#6B575A]"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <section className={`${manageCard} space-y-2`}>
            <h3 className="text-[15px] font-bold">Overall Performance ({range === 0 ? "All" : `${range} Days`})</h3>
            <Chart points={series} />
            <p className={`text-[11px] ${manageMuted}`}>Pink is check-ins. Blush is new members.</p>
          </section>
          <div className="grid grid-cols-3 gap-2">
            <div className={`${manageCard} px-2 py-3 text-center`}>
              <Users size={16} className="mx-auto text-[#E22C69]" />
              <p className="mt-1 text-[18px] font-bold tabular-nums">+{stats?.joinedInRange ?? 0}</p>
              <p className={`text-[11px] ${manageMuted}`}>New Members</p>
            </div>
            <div className={`${manageCard} px-2 py-3 text-center`}>
              <CheckCircle2 size={16} className="mx-auto text-[#E22C69]" />
              <p className="mt-1 text-[18px] font-bold tabular-nums">{stats?.checkins ?? 0}</p>
              <p className={`text-[11px] ${manageMuted}`}>Check-ins</p>
            </div>
            <div className={`${manageCard} px-2 py-3 text-center`}>
              <BarChart3 size={16} className="mx-auto text-[#E22C69]" />
              <p className="mt-1 text-[18px] font-bold tabular-nums">{participation}%</p>
              <p className={`text-[11px] ${manageMuted}`}>Participation</p>
            </div>
          </div>
          <section className="space-y-2">
            <h3 className="text-[15px] font-bold">Top Activities</h3>
            {topActivities.length === 0 ? <Empty title="No journeys or routines yet." /> : null}
            {topActivities.map((item) => (
              <button key={item.id} type="button" onClick={item.open} className={`${manageCard} flex w-full items-center gap-3 text-left`}>
                <CoverThumb path={journeys.find((journey) => journey.id === item.id)?.cover_path ?? routines.find((routine) => routine.id === item.id)?.cover_path} title={item.title} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold">{item.title}</span>
                  <span className={`block text-[12px] ${manageMuted}`}>
                    {item.count} {item.unit}
                  </span>
                </span>
                <ChevronRight size={16} className="text-[#B0194A]" />
              </button>
            ))}
          </section>
        </>
      ) : null}

      {!loading && !form && tab === "activities" ? (
        <>
          <div className="flex gap-2">
            {(
              [
                ["all", "All"],
                ["journeys", "Journeys"],
                ["routines", "Routines"],
                ["products", "Tests"],
              ] as Array<[Filter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`h-9 rounded-full px-3 text-[12px] font-semibold ${filter === key ? "bg-[#FFC7DC] text-[#2A0A1A]" : "bg-[#F7EFF1] text-[#6B575A]"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {items.length === 0 ? <Empty title="Nothing here yet." /> : null}
          {items.map((item) => (
            <article key={item.key} className={`${manageCard} space-y-2`}>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => item.detail && openView(circleId, item.detail)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <CoverThumb path={item.cover} title={item.title} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold">{item.title}</span>
                    <span className={`block text-[12px] ${manageMuted}`}>
                      {[
                        item.summary ? `${item.summary.participants} ${item.kind === "routines" ? "tracking" : "participants"}` : null,
                        item.summary ? `${item.summary.checkedInToday} checked in today` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </button>
                <span className="shrink-0 rounded-full bg-[#E7F6EC] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#1F6B3A]">{item.status === "active" ? "Active" : item.status}</span>
                <button type="button" aria-label={`Manage ${item.title}`} onClick={() => setOpenMenu(openMenu === item.key ? null : item.key)} className="flex h-9 w-9 items-center justify-center">
                  <MoreHorizontal size={18} />
                </button>
              </div>
              {openMenu === item.key ? (
                <div className="flex flex-wrap gap-2">
                  {item.detail ? (
                    <button type="button" onClick={() => openView(circleId, item.detail!)} className="rounded-full bg-[#FFC7DC] px-3 py-1.5 text-[12px] font-semibold text-[#2A0A1A]">
                      Open
                    </button>
                  ) : null}
                  {item.actions.map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      onClick={() => !busy && void run(() => item.setStatus(action.status), load)}
                      className="rounded-full border border-[#E8D5D8] px-3 py-1.5 text-[12px] font-semibold"
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </article>
          ))}
          <button type="button" onClick={() => setForm("pick")} className={managePrimary}>
            Create Activity
          </button>
        </>
      ) : null}

      {!loading && !form && tab === "members" ? (
        <>
          <div className="flex gap-2 overflow-x-auto">
            {(["all", "active", "new", "top"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setMemberFilter(item)}
                className={`h-9 rounded-full px-3 text-[12px] font-semibold capitalize ${memberFilter === item ? "bg-[#FFC7DC] text-[#2A0A1A]" : "bg-[#F7EFF1] text-[#6B575A]"}`}
              >
                {item === "all" ? `All (${members.length})` : item}
              </button>
            ))}
          </div>
          {shownMembers.length === 0 ? <Empty title="No members match." /> : null}
          {shownMembers.map((member) => (
            <article key={member.user_id} className={`${manageCard} space-y-2`}>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FBE9EE] text-[14px] font-bold text-[#B0194A]">
                  {member.avatar_url ? <img src={member.avatar_url} alt="" className="h-full w-full object-cover" /> : member.display_name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold">{member.display_name}</span>
                  <span className={`block text-[12px] ${manageMuted}`}>
                    <span className="capitalize">{member.status}</span> · {member.checkin_count} check-in{member.checkin_count === 1 ? "" : "s"}
                  </span>
                </span>
                {member.role !== "owner" && member.user_id !== profileId && (isOwner || member.role !== "moderator") ? (
                  <button type="button" aria-label={`Manage ${member.display_name}`} onClick={() => setOpenMenu(openMenu === member.user_id ? null : member.user_id)} className="flex h-9 w-9 items-center justify-center">
                    <MoreHorizontal size={18} />
                  </button>
                ) : null}
              </div>
              {confirmRole === member.user_id ? (
                <p className={`text-[12px] ${manageMuted}`}>Moderators can manage journeys, activities and members. Only you can change Circle settings.</p>
              ) : null}
              {openMenu === member.user_id && member.role !== "owner" && member.user_id !== profileId && (isOwner || member.role !== "moderator") ? (
                <div className="flex flex-wrap gap-2">
                  {member.status === "pending" ? (
                    <>
                      <button type="button" onClick={() => !busy && void run(() => approveCircleJoinRequest(circleId, member.user_id, true), loadMembers)} className="rounded-full bg-[#FFC7DC] px-3 py-1.5 text-[12px] font-semibold text-[#2A0A1A]">
                        Approve
                      </button>
                      <button type="button" onClick={() => !busy && void run(() => approveCircleJoinRequest(circleId, member.user_id, false), loadMembers)} className="rounded-full border border-[#E8D5D8] px-3 py-1.5 text-[12px] font-semibold">
                        Decline
                      </button>
                    </>
                  ) : (
                    <>
                      {isOwner && member.status === "active" ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (busy) return;
                            if (member.role === "member" && confirmRole !== member.user_id) {
                              setConfirmRole(member.user_id);
                              return;
                            }
                            setConfirmRole(null);
                            void run(() => setCircleMemberRole(circleId, member.user_id, member.role === "moderator" ? "member" : "moderator"), loadMembers);
                          }}
                          className="rounded-full border border-[#E8D5D8] px-3 py-1.5 text-[12px] font-semibold"
                        >
                          {member.role === "moderator" ? "Remove moderator" : confirmRole === member.user_id ? "Confirm moderator" : "Make moderator"}
                        </button>
                      ) : null}
                      <button type="button" onClick={() => !busy && void run(() => setCircleMemberStatus(circleId, member.user_id, "removed"), loadMembers)} className="rounded-full border border-[#E8D5D8] px-3 py-1.5 text-[12px] font-semibold">
                        Remove
                      </button>
                      <button type="button" onClick={() => !busy && void run(() => setCircleMemberStatus(circleId, member.user_id, "blocked"), loadMembers)} className="rounded-full border border-[#E8D5D8] px-3 py-1.5 text-[12px] font-semibold">
                        Block
                      </button>
                    </>
                  )}
                </div>
              ) : null}
            </article>
          ))}
        </>
      ) : null}

      {!loading && !form && tab === "insights" && audience ? (
        audience.memberCount < audience.minimumMembers ? (
          <Empty title={`Audience breakdowns appear once a Circle has ${audience.minimumMembers} members, so no one can be picked out.`} />
        ) : (
          <>
            <p className={`text-[13px] ${manageMuted}`}>Know your community better.</p>
            <section className={`${manageCard} space-y-3`}>
              <h3 className="text-[15px] font-bold">Skin Types (Members)</h3>
              <Donut rows={audience.skinTypes} members={audience.memberCount} />
            </section>
            <section className={`${manageCard} space-y-2`}>
              <h3 className="text-[15px] font-bold">Popular Products</h3>
              <p className={`text-[12px] ${manageMuted}`}>Based on member routines and shelves.</p>
              {audience.popularProducts.length === 0 ? <p className={`text-[13px] ${manageMuted}`}>No product is shared by enough members yet.</p> : null}
              {audience.popularProducts.map((row) => (
                <p key={row.productId} className="flex items-center gap-3 text-[13px]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FBE9EE] text-[12px] font-bold text-[#B0194A]">
                    {(row.brand || row.name).charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {row.brand} {row.name}
                  </span>
                  <span className="shrink-0 tabular-nums">{row.members} members</span>
                  <ChevronRight size={16} className="text-[#B0194A]" />
                </p>
              ))}
            </section>
          </>
        )
      ) : null}

      {!loading && !form && tab === "settings" && circle && isOwner ? <CircleSettings circle={circle} onSaved={load} onManageRoles={() => setTab("members")} /> : null}
      {!loading && !form && tab === "settings" && circle && !isOwner ? <p className={`text-[13px] ${manageMuted}`}>Only the Circle owner can change settings.</p> : null}
    </FlowScreen>
  );
}
