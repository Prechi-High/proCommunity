import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Plus, Sparkles, Users } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import {
  Chip,
  Empty,
  ErrorNote,
  FlowScreen,
  Skeleton,
  card,
  circleCard,
  circleMuted,
  circlePrimary,
  circleSecondary,
  field,
  muted,
  secondaryButton,
  refreshStoreRoutines,
} from "@/components/routine/routineUi";
import { ScheduleEditor, scheduleProblem, scheduleRowSummary, type ScheduleRow } from "@/components/routine/ScheduleEditor";
import {
  listMyActiveJourneys,
  listMyCircles,
  loadCircleCatalog,
  type CircleCatalog,
  type MyCircle,
  type ProgramJourney,
  type ProgramProduct,
  type ProgramRoutine,
} from "@/services/circleCatalogService";
import {
  GOAL_OPTIONS,
  createPersonalRoutine,
  isDuplicateActive,
  localDateString,
  routineErrorMessage,
  setRoutineState,
} from "@/services/routineLifecycleService";
import { signedCircleMediaUrl } from "@/services/circleProgramService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { ShelfItem } from "@/types/unmask";

export type CreateEntry = {
  circleId?: string;
  circleJourneyId?: string;
  programRoutineId?: string;
  journeyId?: string;
};

type Step =
  | "start"
  | "circles"
  | "programs"
  | "journeyRoutine"
  | "match"
  | "goal"
  | "journey"
  | "products"
  | "schedule"
  | "review"
  | "success";

type Props = {
  entry?: CreateEntry;
  onClose: () => void;
  onView: (routineId: string) => void;
  onTrack: (routineId: string) => void;
};

const DURATIONS = [7, 14, 21, 30, 60, 90];

function productRole(name: string) {
  const text = name.toLowerCase();
  if (/clean|wash|foam/.test(text)) return "Cleanser";
  if (/sun|spf/.test(text)) return "Sunscreen";
  if (/moist|cream|lotion/.test(text)) return "Moisturizer";
  if (/serum|niacin|treat|retin|toner|essence/.test(text)) return "Treatment";
  return "Step";
}

function rowFromShelf(item: ShelfItem, program?: ProgramProduct): ScheduleRow {
  return {
    shelfItemId: item.id,
    name: item.productName,
    brand: item.brand,
    image: item.image,
    times: program?.times ?? ["morning"],
    frequency: program?.frequency ?? "daily",
    weekdays: program?.weekdays ?? [],
    intervalDays: program?.intervalDays ?? 3,
    note: "",
  };
}

function matchShelf(product: ProgramProduct, shelf: ShelfItem[]): ShelfItem | undefined {
  const name = product.name.trim().toLowerCase();
  const brand = product.brand.trim().toLowerCase();
  return (
    shelf.find((item) => product.variantId && item.variantId === product.variantId) ??
    shelf.find((item) => product.productId && item.productId === product.productId) ??
    shelf.find(
      (item) => item.productName.trim().toLowerCase() === name && (!brand || item.brand.trim().toLowerCase() === brand),
    )
  );
}

export function CreateRoutineFlow({ entry, onClose, onView, onTrack }: Props) {
  const shelf = useUnmaskStore((s) => s.shelf);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const [history, setHistory] = useState<Step[]>([entry?.circleId ? "programs" : "start"]);
  const step = history[history.length - 1];
  const go = (next: Step) => setHistory((items) => [...items, next]);
  const back = () => (history.length > 1 ? setHistory((items) => items.slice(0, -1)) : onClose());

  const [circles, setCircles] = useState<MyCircle[] | null>(null);
  const [circleImages, setCircleImages] = useState<Record<string, string>>({});
  const [circle, setCircle] = useState<{ id: string; name: string } | null>(
    entry?.circleId ? { id: entry.circleId, name: "" } : null,
  );
  const [catalog, setCatalog] = useState<CircleCatalog | null>(null);
  const [mode, setMode] = useState<"journeys" | "routines">(entry?.circleId && !entry?.circleJourneyId ? "routines" : "journeys");
  const [programJourney, setProgramJourney] = useState<ProgramJourney | null>(null);
  const [programRoutine, setProgramRoutine] = useState<ProgramRoutine | null>(null);
  const [matches, setMatches] = useState<Record<string, string | "ignore">>({});

  const [goal, setGoal] = useState<string>("");
  const [goalLabel, setGoalLabel] = useState("");
  const [journeys, setJourneys] = useState<Array<{ id: string; title: string; hasRoutine: boolean }> | null>(null);
  const [journeyId, setJourneyId] = useState<string | null>(entry?.journeyId ?? null);
  const [replaceJourneyRoutine, setReplaceJourneyRoutine] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [name, setName] = useState("");
  const [programImages, setProgramImages] = useState<Record<string, string>>({});
  const [duration, setDuration] = useState<number | null>(30);
  const [startDate, setStartDate] = useState(localDateString());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const appliedEntry = useRef(false);

  const isCircleFlow = Boolean(programRoutine || programJourney);

  useEffect(() => {
    if (step !== "circles" && step !== "programs") return;
    let cancelled = false;
    setLoadError(null);
    listMyCircles()
      .then(async (items) => {
        if (cancelled) return;
        setCircles(items);
        setCircle((current) =>
          current && !current.name ? { ...current, name: items.find((item) => item.id === current.id)?.name ?? "" } : current,
        );
        const urls = await Promise.all(items.map(async (item) => [item.id, await signedCircleMediaUrl(item.imagePath)] as const));
        if (!cancelled) setCircleImages(Object.fromEntries(urls.filter(([, url]) => url)) as Record<string, string>);
      })
      .catch((err) => !cancelled && setLoadError(routineErrorMessage(err, "Could not load your Circles.")));
    return () => {
      cancelled = true;
    };
  }, [step, reloadKey]);

  useEffect(() => {
    if (!circle) return;
    let cancelled = false;
    setCatalog(null);
    setLoadError(null);
    loadCircleCatalog(circle.id)
      .then((data) => {
        if (cancelled) return;
        setCatalog(data);
        void Promise.all([...data.journeys, ...data.routines].map(async (item) => [item.id, await signedCircleMediaUrl(item.coverPath)] as const))
          .then((entries) => { if (!cancelled) setProgramImages(Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => Boolean(entry[1])))); });
        if (!data.journeys.length) setMode("routines");
      })
      .catch((err) => !cancelled && setLoadError(routineErrorMessage(err, "This Circle is unavailable right now.")));
    return () => {
      cancelled = true;
    };
  }, [circle?.id, reloadKey]);

  // Deep links and Circle screens can open the flow on a specific program.
  useEffect(() => {
    if (!catalog || appliedEntry.current) return;
    if (entry?.circleJourneyId) {
      const journey = catalog.journeys.find((item) => item.id === entry.circleJourneyId);
      const routine = entry.programRoutineId ? catalog.routines.find((item) => item.id === entry.programRoutineId) : null;
      if (journey && routine) {
        appliedEntry.current = true;
        chooseRoutine(routine, journey);
      } else if (journey) {
        appliedEntry.current = true;
        setProgramJourney(journey);
        setMode("routines");
      }
    } else if (entry?.programRoutineId) {
      const routine = catalog.routines.find((item) => item.id === entry.programRoutineId);
      if (routine) {
        appliedEntry.current = true;
        chooseRoutine(routine, null);
      }
    }
  }, [catalog]);

  useEffect(() => {
    if (step !== "journey" && step !== "review") return;
    listMyActiveJourneys()
      .then(setJourneys)
      .catch(() => setJourneys([]));
  }, [step]);

  const chooseRoutine = (routine: ProgramRoutine, journey: ProgramJourney | null) => {
    setProgramRoutine(routine);
    setProgramJourney(journey);
    setName(routine.name);
    setDuration(journey?.durationDays ?? routine.durationDays ?? 30);
    setMatches({});
    setError(null);
    go("match");
  };

  const chooseJourney = (journey: ProgramJourney) => {
    setProgramJourney(journey);
    setProgramRoutine(null);
    setDuration(journey.durationDays ?? 30);
    setName(journey.title);
    go("journeyRoutine");
  };

  const resolvedMatches = useMemo(
    () =>
      (programRoutine?.products ?? []).map((product) => {
        const chosen = matches[product.key];
        const item = chosen === "ignore" ? undefined : chosen ? shelf.find((s) => s.id === chosen) : matchShelf(product, shelf);
        return { product, item, ignored: chosen === "ignore" };
      }),
    [programRoutine, matches, shelf],
  );
  const routineMode = programJourney?.routinePolicy ?? programRoutine?.participationMode ?? "recommended";
  const fixedRoutine = Boolean(programRoutine);

  const continueFromMatch = () => {
    const seen = new Set<string>();
    const next: ScheduleRow[] = [];
    for (const { product, item } of resolvedMatches) {
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        next.push(rowFromShelf(item, product));
      }
    }
    setRows(next);
    go("schedule");
  };

  const continueFromProducts = () => {
    setRows(
      selected.map((id) => rows.find((row) => row.shelfItemId === id) ?? rowFromShelf(shelf.find((s) => s.id === id)!)),
    );
    if (!name) {
      const label = goal === "other" ? goalLabel : GOAL_OPTIONS.find((g) => g.id === goal)?.label;
      setName(label ? `${label} Routine` : "My Routine");
    }
    go("schedule");
  };

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const id = await createPersonalRoutine({
        name: name.trim(),
        goal: isCircleFlow ? undefined : goal || undefined,
        goalLabel: goal === "other" ? goalLabel.trim() : undefined,
        routineType: duration ? "time_based" : "ongoing",
        durationDays: duration ?? undefined,
        startDate,
        journeyId: programJourney ? null : journeyId,
        circleJourneyId: programJourney?.id ?? null,
        sourceCircleRoutineId: programRoutine?.source === "program" ? programRoutine.id : null,
        sourceActivityId: programRoutine?.source === "activity" ? programRoutine.id : null,
        replaceJourneyRoutine,
        products: rows.map((row) => ({
          shelfItemId: row.shelfItemId,
          times: row.times,
          frequency: row.frequency,
          weekdays: row.frequency === "specific_days" ? row.weekdays : undefined,
          intervalDays: row.frequency === "custom" ? row.intervalDays : undefined,
          note: row.note || undefined,
        })),
      });
      setCreatedId(id);
      await refreshStoreRoutines().catch(() => undefined);
      void useUnmaskStore.getState().refreshJourneysFromServer();
      go("success");
    } catch (err) {
      if (isDuplicateActive(err) && /journey/i.test((err as Error).message)) setReplaceJourneyRoutine(false);
      setError(routineErrorMessage(err, "Your routine wasn't created. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const trackNow = async () => {
    if (!createdId) return;
    if (startDate > localDateString()) {
      setBusy(true);
      try {
        await setRoutineState(createdId, "start");
        await refreshStoreRoutines();
      } catch (err) {
        setError(routineErrorMessage(err, "Could not start the routine."));
        setBusy(false);
        return;
      }
    }
    onTrack(createdId);
  };

  const addProductTile = (
    <button
      type="button"
      onClick={() => openAddShelfModal()}
      className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-[#FFC7DC]/50 text-[12px] font-semibold text-[#FFC7DC]"
    >
      <Plus size={20} />
      Add product
    </button>
  );

  if (step === "start") {
    return (
      <FlowScreen tone="circle" title="Create Routine" onClose={onClose}>
        <p className="font-editorial pt-4 text-center text-[26px] font-bold leading-tight">How do you want to get started?</p>
        <button type="button" onClick={() => go("circles")} className="flex w-full items-center gap-3 rounded-[24px] bg-gradient-to-br from-[#2A060D] to-[#690719] p-5 text-left text-white shadow-[0_12px_28px_rgba(105,7,25,0.3)]">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15">
            <Users size={22} />
          </span>
          <span className="flex-1">
            <span className="block text-[17px] font-bold">Use from a Circle</span>
            <span className="block text-[13px] text-white/75">Follow a routine or journey your creators run.</span>
          </span>
          <ChevronRight size={18} />
        </button>
        <button type="button" onClick={() => go("goal")} className={`${circleCard} flex w-full items-center gap-3 p-5 text-left`}>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FBE9EE] text-[#B0194A] dark:bg-[#211216]">
            <Sparkles size={22} />
          </span>
          <span className="flex-1">
            <span className="block text-[17px] font-bold">Create a Custom Routine</span>
            <span className={`block text-[13px] ${circleMuted}`}>Build your own from your Shelf.</span>
          </span>
          <ChevronRight size={18} />
        </button>
      </FlowScreen>
    );
  }

  if (step === "circles") {
    return (
      <FlowScreen tone="circle" title="Choose from Your Circles" onBack={back} onClose={onClose}>
        {loadError ? <ErrorNote message={loadError} onRetry={() => setReloadKey((key) => key + 1)} /> : null}
        {circles === null && !loadError ? (
          <>
            <Skeleton />
            <Skeleton />
          </>
        ) : circles && circles.length === 0 ? (
          <Empty title="Join a Circle to use its routines and journeys." action="Create my own" onAction={() => go("goal")} />
        ) : (
          circles?.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setCircle({ id: item.id, name: item.name });
                setCatalog(null);
                setMode("journeys");
                go("programs");
              }}
              className={`${circleCard} flex w-full items-center gap-3 text-left`}
            >
              <span className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#FBE9EE] dark:bg-[#211216]">
                {circleImages[item.id] ? <img src={circleImages[item.id]} alt="" className="h-full w-full object-cover" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold">{item.name}</span>
                <span className={`block truncate text-[12px] ${circleMuted}`}>{item.memberCount} members · {item.description}</span>
              </span>
              <ChevronRight size={18} />
            </button>
          ))
        )}
      </FlowScreen>
    );
  }

  if (step === "programs") {
    const circleName = circle?.name || circles?.find((item) => item.id === circle?.id)?.name || "Circle";
    return (
      <FlowScreen tone="circle" title={circleName} onBack={back} onClose={onClose}>
        <div className="grid grid-cols-2 gap-1 rounded-full bg-[#F7EFF1] p-1 dark:bg-[#1B1316]">
          {(["journeys", "routines"] as const).map((item) => (
            <Chip key={item} selected={mode === item} onClick={() => setMode(item)}>
              {item === "journeys" ? "Journeys" : "Routines"}
            </Chip>
          ))}
        </div>
        {loadError ? <ErrorNote message={loadError} onRetry={() => setReloadKey((key) => key + 1)} /> : null}
        {catalog === null && !loadError ? (
          <>
            <Skeleton />
            <Skeleton />
          </>
        ) : catalog && (mode === "journeys" ? catalog.journeys : catalog.routines).length === 0 ? (
          <Empty title="No routines or journeys are available here yet." />
        ) : mode === "journeys" ? (
          catalog?.journeys.map((journey) => (
            <div key={journey.id} className={`${circleCard} space-y-2`}>
              {programImages[journey.id] && <img src={programImages[journey.id]} alt="" className="h-32 w-full rounded-xl object-cover" />}
              <p className="text-[16px] font-bold">{journey.title}</p>
              {journey.description ? <p className={`text-[13px] ${circleMuted}`}>{journey.description}</p> : null}
              <p className={`text-[12px] ${circleMuted}`}>
                {journey.durationDays ? `${journey.durationDays} days` : "Ongoing"} · {journey.tracking} tracking
              </p>
              <button type="button" onClick={() => chooseJourney(journey)} className={circlePrimary}>
                Use This Journey
              </button>
            </div>
          ))
        ) : (
          catalog?.routines.map((routine) => (
            <div key={routine.id} className={`${circleCard} space-y-2`}>
              {programImages[routine.id] && <img src={programImages[routine.id]} alt="" className="h-32 w-full rounded-xl object-cover" />}
              <p className="text-[16px] font-bold">{routine.name}</p>
              {routine.description ? <p className={`text-[13px] ${circleMuted}`}>{routine.description}</p> : null}
              <p className={`text-[12px] ${circleMuted}`}>
                {routine.products.length} {routine.products.length === 1 ? "product" : "products"}{routine.durationDays ? ` · ${routine.durationDays} days` : ""}
                {routine.source === "program" ? ` · ${routine.tracking} tracking` : ""}
              </p>
              <button type="button" disabled={routine.products.length === 0 && routine.participationMode !== "open"} onClick={() => chooseRoutine(routine, programJourney)} className={circlePrimary}>
                Use This Routine
              </button>
            </div>
          ))
        )}
        <p className={`text-center text-[12px] ${circleMuted}`}>It will be added to your Routines and you can start tracking immediately.</p>
      </FlowScreen>
    );
  }

  if (step === "journeyRoutine" && programJourney) {
    const available = catalog?.routines.filter((routine) => programJourney.routineIds.includes(routine.id)) ?? [];
    return (
      <FlowScreen tone="sheet" title={programJourney.title} onBack={back} onClose={onClose}>
        <p className={`text-[13px] ${muted}`}>
          Created by {circle?.name || circles?.find((item) => item.id === circle?.id)?.name || "your Circle"} ·{" "}
          {programJourney.durationDays ? `${programJourney.durationDays} days` : "Ongoing"} · {programJourney.tracking} tracking
        </p>
        <p className="text-[16px] font-bold">Choose Your Routine</p>
        <p className={`text-[13px] ${muted}`}>Select the best routine for your skin and goals.</p>
        {available.map((routine) => (
          <button key={routine.id} type="button" onClick={() => chooseRoutine(routine, programJourney)} className={`${card} flex w-full items-center gap-3 text-left`}>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">{routine.name}</span>
              <span className={`block text-[12px] ${muted}`}>
                {routine.products.length} {routine.products.length === 1 ? "product" : "products"} · {routine.tracking} tracking
              </span>
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
        {programJourney.routinePolicy !== "required" || available.length === 0 ? (
          <button
            type="button"
            onClick={() => {
              setProgramRoutine(null);
              go("products");
            }}
            className={`${secondaryButton} w-full`}
          >
            Use my own products
          </button>
        ) : (
          <p className={`text-[12px] ${muted}`}>This journey asks members to follow one of its routines.</p>
        )}
      </FlowScreen>
    );
  }

  if (step === "match" && programRoutine) {
    const usable = resolvedMatches.filter((m) => m.item).length;
    return (
      <FlowScreen
        tone="sheet"
        title="Set Up Your Routine"
        onBack={back}
        onClose={onClose}
        footer={
          <button type="button" disabled={usable === 0 || (routineMode === "required" && usable !== resolvedMatches.length)} onClick={continueFromMatch} className={circlePrimary}>
            Continue →
          </button>
        }
      >
        <div className="flex items-start gap-3 rounded-[18px] border border-[#E22C69] bg-[#FFF7F8] p-3">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold">Use My Shelf Products</span>
            <span className={`mt-1 block text-[13px] ${muted}`}>Build this routine with products you have, or can add, in your shelf. The Circle routine is never changed.</span>
          </span>
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E22C69] text-white">
            <Check size={14} />
          </span>
        </div>
        <p className={`text-[13px] ${muted}`}>Set up your {programRoutine.name} using products from your shelf.</p>
        {routineMode !== "required" && <button type="button" className={secondaryButton} onClick={() => {
          setProgramRoutine(null);
          setSelected([]);
          setRows([]);
          go("products");
        }}>Create my own routine instead</button>}
        <p className="text-[14px] font-semibold">Match With Your Shelf</p>
        {resolvedMatches.map(({ product, item, ignored }) => (
          <div key={product.key} className={`${card} space-y-3`}>
            <div className="flex items-center gap-3">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${item ? "border-[#E22C69] bg-[#E22C69] text-white" : "border-[#D9B8BF]"}`}>
                {item ? <Check size={13} /> : null}
              </span>
              <SafeImage src={item?.image || product.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold text-[#B0194A]">{productRole(product.name)}</p>
                <p className="truncate text-[14px] font-semibold">{product.name}</p>
                <p className={`truncate text-[12px] ${muted}`}>{product.brand}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  item ? "bg-[#E7F6EC] text-[#1F6B3A]" : ignored ? "bg-[#F1EDEE] text-[#6B575A]" : "bg-[#FFF1E3] text-[#8A4B12]"
                }`}
              >
                {item ? "In Your Shelf" : ignored ? "Skipped" : "Not in Your Shelf"}
              </span>
            </div>
            {!item ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => openAddShelfModal(product.productId)} className={secondaryButton}>
                  Get it Now
                </button>
                <button
                  type="button"
                  onClick={() => openAddShelfModal(product.productId)}
                  className={secondaryButton}
                >
                  I Have It, Add to Shelf
                </button>
                {routineMode !== "required" && <button
                  type="button"
                  onClick={() => setMatches((current) => ({ ...current, [product.key]: "ignore" }))}
                  className={secondaryButton}
                >
                  Ignore
                </button>}
              </div>
            ) : null}
            {shelf.length && routineMode !== "required" ? (
              <select
                aria-label={`Use a Shelf product for ${product.name}`}
                value={item?.id ?? (ignored ? "ignore" : "")}
                onChange={(event) =>
                  setMatches((current) => {
                    const next = { ...current };
                    if (event.target.value) next[product.key] = event.target.value;
                    else delete next[product.key];
                    return next;
                  })
                }
                className="sr-only"
              >
                <option value="">{item ? "In Your Shelf" : "Choose from Shelf"}</option>
                {shelf.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.brand} {s.productName}
                  </option>
                ))}
                <option value="ignore">Leave this step out</option>
              </select>
            ) : null}
          </div>
        ))}
        <button
          type="button"
          onClick={() => {
            setProgramRoutine(null);
            go("products");
          }}
          className="flex h-12 w-full items-center justify-between rounded-[16px] bg-white px-3 text-[14px] font-semibold"
        >
          Create My Own Routine Instead
          <ChevronRight size={16} />
        </button>
      </FlowScreen>
    );
  }

  if (step === "goal") {
    return (
      <FlowScreen
        tone="circle"
        title="What's your goal?"
        onBack={back}
        onClose={onClose}
        footer={
          <button type="button" disabled={!name.trim() || !goal || (goal === "other" && !goalLabel.trim())} onClick={() => go("journey")} className={circlePrimary}>
            Continue
          </button>
        }
      >
        <label className="block space-y-1">
          <span className="text-[13px] font-semibold">Routine name</span>
          <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="e.g. Morning Routine" className={field} />
        </label>
        <p className="text-[15px] font-semibold">What is your goal?</p>
        <div className="grid grid-cols-2 gap-2">
          {GOAL_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={goal === option.id}
              onClick={() => setGoal(option.id)}
              className={`min-h-[64px] rounded-2xl border px-3 text-[14px] font-semibold ${
                goal === option.id ? "border-[#B0194A] bg-[#FBE9EE] dark:bg-[#211216]" : "border-[#EFE2E2] bg-white dark:border-[#261C1F] dark:bg-[#120C0E]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {goal === "other" ? (
          <input value={goalLabel} maxLength={120} onChange={(e) => setGoalLabel(e.target.value)} placeholder="Describe your goal" aria-label="Your goal" className={field} />
        ) : null}
      </FlowScreen>
    );
  }

  if (step === "journey") {
    return (
      <FlowScreen
        tone="circle"
        title="Add to a Journey?"
        onBack={back}
        onClose={onClose}
        footer={
          <button type="button" onClick={() => go("products")} className={circlePrimary}>
            Continue
          </button>
        }
      >
        <button type="button" aria-pressed={journeyId === null} onClick={() => setJourneyId(null)} className={`${circleCard} flex w-full items-center justify-between text-left`}>
          <span className="text-[14px] font-semibold">No journey, just the routine</span>
          {journeyId === null ? <Check size={18} className="text-[#B0194A]" /> : null}
        </button>
        {journeys === null ? <Skeleton className="h-16" /> : null}
        {journeys?.map((journey) => (
          <button key={journey.id} type="button" aria-pressed={journeyId === journey.id} onClick={() => setJourneyId(journey.id)} className={`${circleCard} flex w-full items-center justify-between gap-3 text-left`}>
            <span>
              <span className="block text-[14px] font-semibold">{journey.title}</span>
              {journey.hasRoutine ? <span className={`block text-[12px] ${circleMuted}`}>Already has a routine</span> : null}
            </span>
            {journeyId === journey.id ? <Check size={18} className="text-[#B0194A]" /> : null}
          </button>
        ))}
      </FlowScreen>
    );
  }

  if (step === "products") {
    return (
      <FlowScreen
        tone="circle"
        title="Choose products"
        onBack={back}
        onClose={onClose}
        footer={
          <button type="button" disabled={selected.length === 0} onClick={continueFromProducts} className={circlePrimary}>
            Continue with {selected.length} product{selected.length === 1 ? "" : "s"}
          </button>
        }
      >
        {shelf.length === 0 ? <p className={`text-[13px] ${circleMuted}`}>Your shelf is empty. Add products to start building your routine.</p> : null}
        <div className="grid grid-cols-3 gap-2">
          {shelf.map((item) => {
            const active = selected.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelected((ids) => (active ? ids.filter((id) => id !== item.id) : [...ids, item.id]))}
                className={`relative rounded-2xl border p-2 text-left ${active ? "border-[#FF4FA0] bg-[#FF4FA0]/20" : "border-white/10 bg-white/8"}`}
              >
                <SafeImage src={item.image} alt="" className="aspect-square w-full rounded-xl object-cover" />
                <span className="mt-1 line-clamp-2 block text-[12px] font-semibold">{item.productName}</span>
                <span className={`block truncate text-[11px] ${circleMuted}`}>{item.brand}</span>
                {active ? (
                  <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#B0194A] text-white">
                    <Check size={13} />
                  </span>
                ) : null}
              </button>
            );
          })}
          {addProductTile}
        </div>
      </FlowScreen>
    );
  }

  if (step === "schedule") {
    const problem = scheduleProblem(rows);
    return (
      <FlowScreen
        tone="sheet"
        title="Set Routine Schedule"
        onBack={back}
        onClose={onClose}
        footer={
          <>
            {error ? <ErrorNote message={error} /> : null}
            {problem ? <p className="text-center text-[12px] text-[#8B1E3C]">{problem}</p> : null}
            <button
              type="button"
              disabled={Boolean(problem) || busy}
              onClick={() => {
                if (programRoutine || programJourney) void create();
                else go("review");
              }}
              className={circlePrimary}
            >
              {programRoutine || programJourney ? (busy ? "Creating…" : "Create Routine →") : "Review routine"}
            </button>
          </>
        }
      >
        <p className={`text-[13px] ${muted}`}>
          Choose when and how often to use each product{programRoutine ? ` for ${programRoutine.name}` : ""}. A product appears in check-in only for its time and day.
        </p>
        {fixedRoutine ? <div className="space-y-3">
          <p className="text-sm font-semibold">Creator’s routine · Read only</p>
          {rows.map((row) => <div key={row.shelfItemId} className={card}>
            <p className="font-bold">{row.name}</p>
            <p className={muted}>{row.brand}</p>
            <p className="mt-2 text-xs">{scheduleRowSummary(row)}</p>
          </div>)}
        </div> : <ScheduleEditor rows={rows} onChange={setRows} />}
      </FlowScreen>
    );
  }

  if (step === "review") {
    const journeyName = programJourney?.title ?? journeys?.find((j) => j.id === journeyId)?.title;
    const journeyBusy = !programJourney && journeys?.find((j) => j.id === journeyId)?.hasRoutine;
    const problem =
      scheduleProblem(rows) ??
      (!name.trim() ? "Give your routine a name." : null) ??
      (journeyBusy && !replaceJourneyRoutine ? "Confirm replacing the journey's current routine." : null);
    return (
      <FlowScreen
        tone="circle"
        title="Review"
        onBack={back}
        onClose={onClose}
        footer={
          <>
            {error ? <ErrorNote message={error} /> : null}
            {problem ? <p className="text-center text-[12px] text-[#8B1E3C]">{problem}</p> : null}
            <button type="button" disabled={busy || Boolean(problem)} onClick={() => void create()} className={circlePrimary}>
              {busy ? "Creating…" : "Create Routine"}
            </button>
          </>
        }
      >
        <label className="block space-y-1">
          <span className="text-[13px] font-semibold">Routine name</span>
          <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        <div className="space-y-2">
          <p className="text-[13px] font-semibold">Duration</p>
          <div className="flex flex-wrap gap-2">
            {DURATIONS.map((days) => (
              <Chip key={days} selected={duration === days} onClick={() => setDuration(days)}>
                {days} days
              </Chip>
            ))}
            <Chip selected={duration === null} onClick={() => setDuration(null)}>
              Ongoing
            </Chip>
          </div>
          {duration !== null ? (
            <label className="flex items-center gap-2 text-[13px]">
              Or
              <input type="number" min={1} max={365} value={duration} onChange={(e) => setDuration(Math.min(365, Math.max(1, Number(e.target.value) || 1)))} className={`${field} w-24`} />
              days
            </label>
          ) : null}
        </div>
        <label className="block space-y-1">
          <span className="text-[13px] font-semibold">Start date</span>
          <input type="date" min={localDateString()} value={startDate} onChange={(e) => setStartDate(e.target.value || localDateString())} className={field} />
        </label>
        <div className={`${circleCard} space-y-2 text-[13px]`}>
          <p className="font-semibold">
            {rows.length} product{rows.length === 1 ? "" : "s"}
            {journeyName ? ` · Part of ${journeyName}` : ""}
            {circle?.name ? ` · ${circle.name}` : ""}
          </p>
          <ul className="space-y-1.5">
            {rows.map((row, index) => (
              <li key={row.shelfItemId} className="flex justify-between gap-3">
                <span className="truncate">
                  {index + 1}. {row.name}
                </span>
                <span className={`shrink-0 ${circleMuted}`}>{scheduleRowSummary(row)}</span>
              </li>
            ))}
          </ul>
        </div>
        {journeyBusy ? (
          <label className="flex items-start gap-2 text-[13px]">
            <input type="checkbox" checked={replaceJourneyRoutine} onChange={(e) => setReplaceJourneyRoutine(e.target.checked)} className="mt-1" />
            Replace the journey's current routine. The old routine and its history are kept.
          </label>
        ) : null}
      </FlowScreen>
    );
  }

  return (
    <FlowScreen
      tone="circle"
      title="Routine Created"
      onClose={onClose}
      footer={
        <>
          {error ? <ErrorNote message={error} /> : null}
          <button type="button" onClick={() => createdId && onView(createdId)} className="h-12 w-full rounded-full bg-[#FFC7DC] text-[14px] font-semibold text-[#2A0A1A]">
            View Routine Details
          </button>
          <button type="button" disabled={busy} onClick={() => void trackNow()} className={circlePrimary}>
            Start My Routine →
          </button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-3 pt-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white text-white">
          <Check size={28} />
        </span>
        <div className="flex h-36 w-36 items-center justify-center rounded-full border-[6px] border-[#FF4FA0] shadow-[0_0_28px_rgba(255,79,160,0.7)]">
          <div className="flex -space-x-3">
            {rows.slice(0, 3).map((row) => (
              <SafeImage key={row.shelfItemId} src={row.image} alt="" className="h-14 w-14 rounded-full border-2 border-[#1C080E] object-cover" />
            ))}
          </div>
        </div>
        <p className="text-[28px] font-bold">Your Routine is Ready! 🎉</p>
        <p className="max-w-[300px] text-[14px] text-white/80">
          {name} has been created and saved to your routines.
          {startDate > localDateString() ? ` It starts on ${startDate}.` : ""}
        </p>
        <div className="flex w-full items-center gap-3 rounded-[18px] bg-white px-4 py-3 text-left text-[#22070B]">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBE9EE] text-[#E22C69]"><Check size={18} /></span>
          <span className="min-w-0 flex-1">
          <p className="text-[15px] font-bold">{name}</p>
          <p className="mt-1 text-[12px] text-[#6B575A]">
            {rows.length} product{rows.length === 1 ? "" : "s"}
            {rows.some((row) => row.times.includes("morning")) && rows.some((row) => row.times.includes("night"))
              ? " · AM & PM"
              : rows.some((row) => row.times.includes("night"))
                ? " · PM"
                : " · AM"}
            {duration ? ` · ${duration} days` : " · Ongoing"}
          </p>
          </span>
          <Check size={18} className="text-[#1F6B3A]" />
        </div>
      </div>
    </FlowScreen>
  );
}
