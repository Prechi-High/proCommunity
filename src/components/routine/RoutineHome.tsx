import { useEffect, useMemo, useState } from "react";
import { BarChart3, Bell, ChevronRight, Plus, Search } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { Chip, Empty, ErrorNote, ProgressBar, Skeleton, card, muted, primaryButton, secondaryButton } from "@/components/routine/routineUi";
import { routineStateLabel } from "@/components/routine/RoutineDetail";
import { listCircleUpdates, type CircleUpdate } from "@/services/circleCatalogService";
import { getRoutineProgress, type RoutineMeta, type RoutineProgress } from "@/services/routineLifecycleService";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Routine } from "@/types/unmask";

type Tab = "all" | "active" | "planned" | "past";

type Props = {
  routines: Array<{ routine: Routine; meta?: RoutineMeta }>;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpen: (routineId: string) => void;
  onCheckIn: (routineId: string) => void;
  onCreate: () => void;
  onCreateJourney: () => void;
  onOpenShelf: () => void;
  onOpenInsights: () => void;
  onOpenCircle: (circleId: string) => void;
  onOpenJourney: (journeyId: string) => void;
};

function stateOf({ routine, meta }: { routine: Routine; meta?: RoutineMeta }) {
  return meta?.status ?? routine.lifecycleStatus ?? "active";
}

const TAB_FILTERS: Record<Tab, (status: string) => boolean> = {
  all: (status) => status !== "archived",
  active: (status) => status === "active" || status === "paused",
  planned: (status) => status === "draft",
  past: (status) => status === "completed" || status === "stopped" || status === "archived",
};

export function RoutineHome(props: Props) {
  const { routines, loading, error } = props;
  const shelf = useUnmaskStore((s) => s.shelf);
  const hydrating = useUnmaskStore((s) => s.isAuthenticated && s.hydratedUserId !== s.profile.id);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const openNotifications = useNavigationStore((s) => s.openNotifications);
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [progress, setProgress] = useState<Record<string, RoutineProgress>>({});
  const [updates, setUpdates] = useState<CircleUpdate[] | null>(null);

  const openIds = useMemo(
    () => routines.filter((item) => TAB_FILTERS.active(stateOf(item))).map((item) => item.routine.id).slice(0, 12),
    [routines],
  );

  useEffect(() => {
    let cancelled = false;
    void Promise.all(openIds.map((id) => getRoutineProgress(id).then((p) => [id, p] as const).catch(() => null))).then((entries) => {
      if (!cancelled) setProgress(Object.fromEntries(entries.filter((e) => e !== null)));
    });
    return () => {
      cancelled = true;
    };
  }, [openIds]);

  useEffect(() => {
    listCircleUpdates()
      .then(setUpdates)
      .catch(() => setUpdates([]));
  }, []);

  const visible = routines
    .filter((item) => TAB_FILTERS[tab](stateOf(item)))
    .filter((item) => !query || `${item.routine.title} ${item.meta?.journeyTitle ?? ""}`.toLowerCase().includes(query.toLowerCase()));
  const creatorUpdates = updates?.filter((u) => u.fromCreator).slice(0, 4) ?? [];
  const otherUpdates = updates?.filter((u) => !u.fromCreator).slice(0, 4) ?? [];

  return (
    <div className="mx-auto max-w-[760px] space-y-6 pb-8">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-editorial text-[32px] font-bold leading-none">My Routine</h1>
        <div className="flex gap-2">
          <button type="button" aria-label="Search routines" aria-pressed={searchOpen} onClick={() => setSearchOpen((v) => !v)} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F7EFF1] dark:bg-[#1B1316]">
            <Search size={17} />
          </button>
          <button type="button" aria-label="Notifications" onClick={openNotifications} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F7EFF1] dark:bg-[#1B1316]">
            <Bell size={17} />
          </button>
        </div>
      </header>
      {searchOpen ? (
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search your routines"
          aria-label="Search your routines"
          className="h-12 w-full rounded-full border border-[#EFE2E2] bg-white px-5 text-[14px] dark:border-[#261C1F] dark:bg-[#120C0E]"
        />
      ) : null}

      <section className="rounded-[26px] bg-gradient-to-br from-[#2A060D] via-[#560212] to-[#9D174D] p-5 text-white shadow-[0_16px_36px_rgba(105,7,25,0.28)]">
        <p className="font-editorial text-[24px] font-bold leading-tight">Build the habit your skin needs</p>
        <p className="mt-1 text-[13px] text-white/75">Use a Circle routine or create your own, then check in daily.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={props.onCreate} className="h-11 rounded-full bg-gradient-to-r from-[#D6336C] to-[#F06595] text-[13px] font-bold shadow-[0_8px_20px_rgba(240,101,149,0.45)]">
            Create Routine
          </button>
          <button type="button" onClick={props.onCreateJourney} className="h-11 rounded-full border border-white/40 text-[13px] font-bold">
            Create Journey
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold">My Shelf</h2>
          <button type="button" onClick={props.onOpenShelf} className="text-[13px] font-semibold text-[#B0194A]">
            {hydrating ? "See all" : `See all (${shelf.length})`}
          </button>
        </div>
        {!hydrating && shelf.length === 0 ? <p className={`text-[13px] ${muted}`}>Your shelf is empty. Add products to start building your routine.</p> : null}
        <div className="flex gap-3 overflow-x-auto pb-1">
          <button type="button" onClick={() => openAddShelfModal()} className="flex h-[118px] w-[92px] shrink-0 flex-col items-center justify-center gap-1 rounded-[20px] border border-dashed border-[#D9B8BF] text-[12px] font-semibold text-[#690719] dark:border-[#3A2B30] dark:text-[#F0A6B8]">
            <Plus size={20} />
            Add Product
          </button>
          {shelf.slice(0, 12).map((item) => (
            <button key={item.id} type="button" onClick={() => navigateContext({ type: "product", id: item.productId })} className="w-[92px] shrink-0 text-left">
              <SafeImage src={item.image} alt={item.productName} className="h-[92px] w-[92px] rounded-[20px] bg-white object-cover" />
              <span className="mt-1 block truncate text-[12px] font-semibold">{item.productName}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold">My Routines</h2>
          <button type="button" onClick={props.onOpenInsights} className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#B0194A]">
            <BarChart3 size={14} /> Insights
          </button>
        </div>
        <div className="flex gap-2">
          {(["all", "active", "planned", "past"] as const).map((item) => (
            <Chip key={item} selected={tab === item} onClick={() => setTab(item)}>
              {item[0].toUpperCase() + item.slice(1)}
            </Chip>
          ))}
        </div>

        {error ? <ErrorNote message={error} onRetry={props.onRetry} /> : null}
        {(loading || hydrating) && routines.length === 0 ? (
          <>
            <Skeleton />
            <Skeleton />
          </>
        ) : visible.length === 0 ? (
          routines.length === 0 ? (
            <Empty title="You haven't created a routine yet. Start with a Circle or create your own." action="Create Routine" onAction={props.onCreate} />
          ) : (
            <Empty title={query ? "No routines match your search." : `No ${tab} routines.`} />
          )
        ) : (
          visible.map((item) => {
            const { routine, meta } = item;
            const status = stateOf(item);
            const p = progress[routine.id];
            const day = p?.currentDay ?? routine.dayCount;
            const total = p?.totalDays ?? routine.totalDays;
            return (
              <article key={routine.id} className={`${card} space-y-3`}>
                {meta?.journeyTitle ? (
                  <button type="button" onClick={() => meta.journeyId && props.onOpenJourney(meta.journeyId)} className="flex w-full items-center justify-between rounded-2xl bg-[#FBE9EE] px-3 py-2 text-left dark:bg-[#211216]">
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-bold">{meta.journeyTitle}</span>
                      {meta.sourceCircleName ? <span className={`block truncate text-[11px] ${muted}`}>{meta.sourceCircleName}</span> : null}
                    </span>
                    <ChevronRight size={15} />
                  </button>
                ) : null}
                <button type="button" onClick={() => props.onOpen(routine.id)} className="flex w-full items-center gap-3 text-left">
                  <SafeImage src={routine.coverImage} alt="" className="h-20 w-20 shrink-0 rounded-[18px] object-cover" />
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[16px] font-bold">{routine.title}</span>
                      <span className="shrink-0 rounded-full bg-[#F4EAEC] px-2 py-0.5 text-[10px] font-bold uppercase text-[#690719] dark:bg-[#1B1316] dark:text-[#F0A6B8]">
                        {routineStateLabel(status)}
                      </span>
                    </span>
                    <span className={`block text-[12px] tabular-nums ${muted}`}>
                      {status === "draft"
                        ? `Planned · starts ${meta?.startAt ? new Date(meta.startAt).toLocaleDateString() : "soon"}`
                        : `Day ${day}${total ? ` of ${total}` : ""}${p ? ` · ${p.percent}%` : ""}`}
                      {!meta?.journeyTitle && meta?.sourceCircleName ? ` · ${meta.sourceCircleName}` : ""}
                    </span>
                    {p ? <ProgressBar percent={p.percent} /> : null}
                  </span>
                </button>
                {routine.steps.length ? (
                  <div className="flex gap-2 overflow-x-auto">
                    {routine.steps.map((step) => (
                      <SafeImage key={step.id} src={step.image} alt={step.productName} className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                    ))}
                  </div>
                ) : null}
                {status === "active" ? (
                  <button type="button" disabled={routine.allDueComplete} onClick={() => props.onCheckIn(routine.id)} className={primaryButton}>
                    {routine.allDueComplete ? "Done for today" : "Continue Today's Routine"}
                  </button>
                ) : (
                  <button type="button" onClick={() => props.onOpen(routine.id)} className={`${secondaryButton} w-full`}>
                    View details
                  </button>
                )}
              </article>
            );
          })
        )}
      </section>

      {creatorUpdates.length ? (
        <section className="space-y-2">
          <h2 className="text-[17px] font-bold">New Updates from Circle Creators</h2>
          {creatorUpdates.map((update) => (
            <UpdateRow key={update.id} update={update} onOpen={props.onOpenCircle} />
          ))}
        </section>
      ) : null}
      {otherUpdates.length ? (
        <section className="space-y-2">
          <h2 className="text-[17px] font-bold">Circle Updates</h2>
          {otherUpdates.map((update) => (
            <UpdateRow key={update.id} update={update} onOpen={props.onOpenCircle} />
          ))}
        </section>
      ) : null}
    </div>
  );
}

function UpdateRow({ update, onOpen }: { update: CircleUpdate; onOpen: (circleId: string) => void }) {
  return (
    <button type="button" onClick={() => onOpen(update.circleId)} className={`${card} block w-full text-left`}>
      <span className={`block text-[12px] ${muted}`}>
        {update.authorName} · {update.circleName} · {new Date(update.createdAt).toLocaleDateString()}
      </span>
      <span className="mt-1 flex items-center gap-3">
        <span className="line-clamp-2 min-w-0 flex-1 text-[14px]">{update.body}</span>
        {update.mediaUrl ? (
          update.mediaIsVideo ? (
            <video src={update.mediaUrl} muted playsInline preload="metadata" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
          ) : (
            <img src={update.mediaUrl} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
          )
        ) : null}
      </span>
    </button>
  );
}
