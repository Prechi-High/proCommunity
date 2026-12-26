import { useState, type ReactNode } from "react";
import { Chip, ErrorNote, FlowScreen, card, field, muted, primaryButton } from "@/components/routine/routineUi";
import { createCircleJourney, createCircleRoutineProgram, type CircleRoutineProgram } from "@/services/circleProgramService";
import { createCircleActivity } from "@/services/circleService";
import { routineErrorMessage } from "@/services/routineLifecycleService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

type FormProps = { circleId: string; onClose: () => void; onSaved: () => void };

function Label({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[13px] font-semibold">{text}</span>
      {children}
    </label>
  );
}

function useSubmit(onSaved: () => void, fallback: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onSaved();
    } catch (err) {
      setError(routineErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, submit };
}

function positiveDays(value: string): number | null {
  const days = Math.floor(Number(value));
  return days > 0 ? days : null;
}

export function JourneyForm({ circleId, routines, onClose, onSaved }: FormProps & { routines: CircleRoutineProgram[] }) {
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("30");
  const [start, setStart] = useState("");
  const [policy, setPolicy] = useState<"required" | "recommended" | "open">("open");
  const [routineIds, setRoutineIds] = useState<string[]>([]);
  const { busy, error, submit } = useSubmit(onSaved, "Could not create the journey.");
  const needsRoutine = policy === "required" && routineIds.length === 0;

  const save = (publish: boolean) => {
    const startAt = start ? new Date(`${start}T00:00:00`) : new Date();
    void submit(() =>
      createCircleJourney({
        circleId,
        title,
        goal,
        description,
        durationDays: positiveDays(duration),
        startAt: startAt.toISOString(),
        routinePolicy: policy,
        status: !publish ? "draft" : startAt.getTime() > Date.now() ? "scheduled" : "active",
        routineIds,
      }),
    );
  };

  return (
    <FlowScreen
      title="Create Journey"
      onClose={onClose}
      footer={
        <>
          {error ? <ErrorNote message={error} /> : null}
          {needsRoutine ? <p className={`text-[12px] ${muted}`}>Attach a Circle routine, or change the routine mode.</p> : null}
          <button type="button" disabled={busy || title.trim().length < 2 || needsRoutine} onClick={() => save(true)} className={primaryButton}>
            {busy ? "Saving…" : "Publish journey"}
          </button>
          <button type="button" disabled={busy || title.trim().length < 2} onClick={() => save(false)} className="h-10 w-full text-[13px] font-semibold">
            Save as draft
          </button>
        </>
      }
    >
      <Label text="Name">
        <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className={field} placeholder="30 Day Glow Journey" />
      </Label>
      <Label text="Goal">
        <input value={goal} maxLength={160} onChange={(e) => setGoal(e.target.value)} className={field} />
      </Label>
      <Label text="Description">
        <textarea value={description} maxLength={600} rows={3} onChange={(e) => setDescription(e.target.value)} className={`${field} py-2`} />
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label text="Duration (days)">
          <input type="number" min={1} max={365} value={duration} onChange={(e) => setDuration(e.target.value)} className={field} />
        </Label>
        <Label text="Start date">
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={field} />
        </Label>
      </div>
      <div className="space-y-2">
        <p className="text-[13px] font-semibold">Routine mode</p>
        <div className="flex gap-2">
          {(["required", "recommended", "open"] as const).map((item) => (
            <Chip key={item} selected={policy === item} onClick={() => setPolicy(item)}>
              {item[0].toUpperCase() + item.slice(1)}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-[13px] font-semibold">Circle routines</p>
        {routines.length === 0 ? <p className={`text-[12px] ${muted}`}>No Circle routines yet. Create one first to attach it.</p> : null}
        <div className="flex flex-wrap gap-2">
          {routines.map((routine) => (
            <Chip
              key={routine.id}
              selected={routineIds.includes(routine.id)}
              onClick={() =>
                setRoutineIds((ids) => (ids.includes(routine.id) ? ids.filter((id) => id !== routine.id) : [...ids, routine.id]))
              }
            >
              {routine.name}
            </Chip>
          ))}
        </div>
      </div>
    </FlowScreen>
  );
}

type Pick = { time: "morning" | "night" | "both"; frequency: "daily" | "every_other_day" };

export function RoutineProgramForm({ circleId, onClose, onSaved }: FormProps) {
  const shelf = useUnmaskStore((s) => s.shelf);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("30");
  const [mode, setMode] = useState<"required" | "recommended" | "open">("open");
  const [picks, setPicks] = useState<Array<{ id: string } & Pick>>([]);
  const { busy, error, submit } = useSubmit(onSaved, "Could not create the routine.");
  const invalid = name.trim().length < 2 || picks.length === 0;

  const update = (id: string, patch: Partial<Pick>) =>
    setPicks((items) => items.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const save = (publish: boolean) =>
    void submit(() =>
      createCircleRoutineProgram({
        circleId,
        name,
        description,
        durationDays: positiveDays(duration),
        participationMode: mode,
        status: publish ? "active" : "draft",
        products: picks.flatMap((pick, index) => {
          const item = shelf.find((entry) => entry.id === pick.id);
          if (!item) return [];
          return [
            {
              name: item.productName,
              brand: item.brand,
              image: item.image,
              productId: item.productId,
              variantId: item.variantId,
              times: pick.time === "both" ? (["morning", "night"] as Array<"morning" | "night">) : [pick.time],
              frequency: pick.frequency,
              sectionKey: pick.time,
              frequencyType: pick.frequency === "every_other_day" ? "interval" : "daily",
              sortOrder: index,
            },
          ];
        }),
      }),
    );

  return (
    <FlowScreen
      title="Create Circle Routine"
      onClose={onClose}
      footer={
        <>
          {error ? <ErrorNote message={error} /> : null}
          <button type="button" disabled={busy || invalid} onClick={() => save(true)} className={primaryButton}>
            {busy ? "Saving…" : "Publish routine"}
          </button>
          <button type="button" disabled={busy || invalid} onClick={() => save(false)} className="h-10 w-full text-[13px] font-semibold">
            Save as draft
          </button>
        </>
      }
    >
      <Label text="Name">
        <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={field} placeholder="Barrier Repair AM/PM" />
      </Label>
      <Label text="Description">
        <textarea value={description} maxLength={600} rows={2} onChange={(e) => setDescription(e.target.value)} className={`${field} py-2`} />
      </Label>
      <Label text="Duration (days)">
        <input type="number" min={1} max={365} value={duration} onChange={(e) => setDuration(e.target.value)} className={field} />
      </Label>
      <div className="space-y-2">
        <p className="text-[13px] font-semibold">Participation</p>
        <div className="flex gap-2">
          {(["required", "recommended", "open"] as const).map((item) => (
            <Chip key={item} selected={mode === item} onClick={() => setMode(item)}>
              {item[0].toUpperCase() + item.slice(1)}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-[13px] font-semibold">Products from your Shelf, in order of use</p>
        {shelf.map((item) => {
          const order = picks.findIndex((pick) => pick.id === item.id);
          const pick = picks[order];
          return (
            <div key={item.id} className={`${card} space-y-2`}>
              <button
                type="button"
                aria-pressed={order >= 0}
                onClick={() =>
                  setPicks((items) =>
                    order >= 0 ? items.filter((entry) => entry.id !== item.id) : [...items, { id: item.id, time: "morning", frequency: "daily" }],
                  )
                }
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-semibold">{item.productName}</span>
                  <span className={`block text-[12px] ${muted}`}>{item.brand}</span>
                </span>
                <span className="shrink-0 text-[12px] font-bold text-[#B0194A]">{order >= 0 ? `Step ${order + 1}` : "Add"}</span>
              </button>
              {pick ? (
                <div className="flex flex-wrap gap-2">
                  {(["morning", "night", "both"] as const).map((time) => (
                    <Chip key={time} selected={pick.time === time} onClick={() => update(item.id, { time })}>
                      {time === "morning" ? "AM" : time === "night" ? "PM" : "AM & PM"}
                    </Chip>
                  ))}
                  <Chip
                    selected={pick.frequency === "every_other_day"}
                    onClick={() => update(item.id, { frequency: pick.frequency === "daily" ? "every_other_day" : "daily" })}
                  >
                    Every other day
                  </Chip>
                </div>
              ) : null}
            </div>
          );
        })}
        <button type="button" onClick={() => openAddShelfModal()} className="text-[13px] font-semibold text-[#B0194A]">
          + Add a product to your Shelf
        </button>
      </div>
    </FlowScreen>
  );
}

export function ActivityForm({ circleId, onClose, onSaved }: FormProps) {
  const profileId = useUnmaskStore((s) => s.profile.id);
  const routines = useUnmaskStore((s) => s.routines).filter((routine) => routine.creatorId === profileId);
  const shelf = useUnmaskStore((s) => s.shelf).filter((item) => item.productId);
  const [type, setType] = useState<"routine" | "product" | "event">("event");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [routineId, setRoutineId] = useState("");
  const [productId, setProductId] = useState("");
  const { busy, error, submit } = useSubmit(onSaved, "Could not create the activity.");

  const missing = type === "routine" ? !routineId : type === "product" ? !productId : false;
  const badDates = Boolean(start && end && end < start);
  const invalid = title.trim().length < 2 || missing || badDates;

  const save = (publish: boolean) => {
    const startAt = start ? new Date(`${start}T00:00:00`) : new Date();
    void submit(() =>
      createCircleActivity({
        circleId,
        type,
        title: title.trim(),
        description: description.trim() || undefined,
        startAt: startAt.toISOString(),
        endAt: end ? new Date(`${end}T23:59:59`).toISOString() : undefined,
        status: !publish ? "draft" : startAt.getTime() > Date.now() ? "scheduled" : "active",
        routineId: type === "routine" ? routineId : undefined,
        productId: type === "product" ? productId : undefined,
      }),
    );
  };

  return (
    <FlowScreen
      title="Create Activity"
      onClose={onClose}
      footer={
        <>
          {error ? <ErrorNote message={error} /> : null}
          {badDates ? <ErrorNote message="The end date is before the start date." /> : null}
          <button type="button" disabled={busy || invalid} onClick={() => save(true)} className={primaryButton}>
            {busy ? "Saving…" : "Publish activity"}
          </button>
          <button type="button" disabled={busy || invalid} onClick={() => save(false)} className="h-10 w-full text-[13px] font-semibold">
            Save as draft
          </button>
        </>
      }
    >
      <div className="flex gap-2">
        {(["event", "routine", "product"] as const).map((item) => (
          <Chip key={item} selected={type === item} onClick={() => setType(item)}>
            {item === "event" ? "Event" : item === "routine" ? "Routine" : "Product test"}
          </Chip>
        ))}
      </div>
      <Label text="Name">
        <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className={field} />
      </Label>
      <Label text="Description">
        <textarea value={description} maxLength={600} rows={3} onChange={(e) => setDescription(e.target.value)} className={`${field} py-2`} />
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <Label text="Start date">
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={field} />
        </Label>
        <Label text="End date">
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={field} />
        </Label>
      </div>
      {type === "routine" ? (
        <Label text="Your routine to share">
          <select value={routineId} onChange={(e) => setRoutineId(e.target.value)} className={field}>
            <option value="">Choose a routine</option>
            {routines.map((routine) => (
              <option key={routine.id} value={routine.id}>
                {routine.title}
              </option>
            ))}
          </select>
        </Label>
      ) : null}
      {type === "product" ? (
        <Label text="Product from your Shelf">
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className={field}>
            <option value="">Choose a product</option>
            {shelf.map((item) => (
              <option key={item.id} value={item.productId}>
                {item.brand} {item.productName}
              </option>
            ))}
          </select>
        </Label>
      ) : null}
    </FlowScreen>
  );
}
