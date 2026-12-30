import { useEffect, useState, type ReactNode } from "react";
import { Chip, ErrorNote, FlowScreen, circlePrimary, field, muted, primaryButton } from "@/components/routine/routineUi";
import { ScheduleEditor, scheduleProblem, type ScheduleRow } from "@/components/routine/ScheduleEditor";
import {
  createCircleJourney,
  createCircleRoutineProgram,
  listCircleRoutines,
  updateCircleJourney,
  uploadCircleMedia,
  type CircleJourneyProgram,
  type CircleRoutineProgram,
} from "@/services/circleProgramService";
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

function dateInput(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function CoverPicker({ file, hasCover, onPick }: { file: File | null; hasCover?: boolean; onPick: (file: File | null) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <label className="relative flex h-36 cursor-pointer items-end justify-center overflow-hidden rounded-[18px] border border-dashed border-[#D9B8BF] bg-[#FBE9EE] px-3 pb-3 text-[13px] font-semibold">
      {preview ? file?.type.startsWith("video/") ? <video src={preview} muted playsInline controls className="absolute inset-0 h-full w-full object-contain bg-black" /> : <img src={preview} alt="Selected cover" className="absolute inset-0 h-full w-full object-cover" /> : null}
      <span className="relative rounded-full bg-white/90 px-3 py-1">{file || hasCover ? "Change Media" : "Cover (Video or Image)"}</span>
      <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
    </label>
  );
}

export function JourneyForm({
  circleId,
  routines,
  journey,
  linkedRoutineIds,
  onClose,
  onSaved,
}: FormProps & { routines: CircleRoutineProgram[]; journey?: CircleJourneyProgram; linkedRoutineIds?: string[] }) {
  const [title, setTitle] = useState(journey?.title ?? "");
  const [goal, setGoal] = useState(journey?.goal ?? "");
  const [description, setDescription] = useState(journey?.description ?? "");
  const [duration, setDuration] = useState(journey ? String(journey.target_value ?? "") : "30");
  const [start, setStart] = useState(dateInput(journey?.start_at));
  const [end, setEnd] = useState(dateInput(journey?.end_at));
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [dateChoice, setDateChoice] = useState<"today" | "tomorrow" | "other">("today");
  const [customDuration, setCustomDuration] = useState(false);
  const [creatingRoutine, setCreatingRoutine] = useState(false);
  const [newRoutines, setNewRoutines] = useState<CircleRoutineProgram[]>([]);
  const dayAt = (offset: number) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return dateInput(date.toISOString());
  };
  const chosenStart = dateChoice === "other" ? start : dayAt(dateChoice === "tomorrow" ? 1 : 0);
  const calculatedEnd = (value: string) => {
    if (!value || !positiveDays(duration)) return "";
    const date = new Date(value + "T12:00:00");
    date.setDate(date.getDate() + Number(duration) - 1);
    return dateInput(date.toISOString());
  };
  const [cover, setCover] = useState<File | null>(null);
  const [policy, setPolicy] = useState<"required" | "recommended" | "open">(journey?.routine_policy ?? "open");
  const [routineIds, setRoutineIds] = useState<string[]>(linkedRoutineIds ?? []);
  const [step, setStep] = useState(1);
  const { busy, error, submit } = useSubmit(onSaved, journey ? "Could not save the journey." : "Could not create the journey.");
  const needsRoutine = policy === "required" && routineIds.length === 0;
  const badDates = Boolean(start && end && end < start);
  const unpublished = !journey || journey.status === "draft" || journey.status === "scheduled";

  const save = (publish: boolean) => {
    const startAt = start ? new Date(`${start}T00:00:00`) : new Date(journey?.start_at ?? Date.now());
    const durationDays = positiveDays(duration);
    const endAt = end
      ? new Date(`${end}T23:59:59`).toISOString()
      : durationDays
        ? new Date(startAt.getTime() + durationDays * 86400000).toISOString()
        : null;
    const published = startAt.getTime() > Date.now() ? ("scheduled" as const) : ("active" as const);
    void submit(async () => {
      const coverPath = cover ? await uploadCircleMedia(circleId, cover, cover.type.startsWith("video/") ? "video" : "image") : undefined;
      const shared = { title, goal, description, durationDays, startAt: startAt.toISOString(), endAt, routinePolicy: policy, routineIds, coverPath };
      if (journey) {
        await updateCircleJourney(journey.id, { ...shared, status: publish && unpublished ? published : undefined });
      } else {
        await createCircleJourney({ ...shared, circleId, status: publish ? published : "draft" });
      }
    });
  };

  const invalid = busy || title.trim().length < 2 || badDates;

  if (creatingRoutine) return <RoutineProgramForm circleId={circleId} onClose={() => setCreatingRoutine(false)} onSaved={() => {
    void listCircleRoutines(circleId).then((items) => {
      const added = items.filter((item) => !routines.some((existing) => existing.id === item.id));
      setNewRoutines(added);
    }).finally(() => setCreatingRoutine(false));
  }} />;
  return (
    <FlowScreen
      tone="sheet"
      title={journey ? "Edit Journey" : "Create Journey"}
      onClose={onClose}
      onBack={step > 1 ? () => setStep(step - 1) : undefined}
      footer={
        <>
          {error ? <ErrorNote message={error} /> : null}
          {badDates ? <ErrorNote message="The end date is before the start date." /> : null}
          {step < 3 ? (
            <button type="button" disabled={step === 1 && (invalid || !positiveDays(duration) || !start)} onClick={() => setStep(3)} className={circlePrimary}>
              Next →
            </button>
          ) : (
            <>
              {needsRoutine ? <p className={`text-[12px] ${muted}`}>Attach a Circle routine, or change the routine mode.</p> : null}
              <button type="button" disabled={invalid || needsRoutine} onClick={() => save(true)} className={circlePrimary}>
                {busy ? "Saving…" : unpublished ? (start && start > dateInput(new Date().toISOString()) ? "Schedule journey" : "Publish journey") : "Save changes"}
              </button>
              {!journey || journey.status === "draft" ? (
                <button type="button" disabled={invalid} onClick={() => save(false)} className="h-10 w-full text-[13px] font-semibold">
                  Save as draft
                </button>
              ) : null}
            </>
          )}
        </>
      }
    >
      <p className={`text-[12px] ${muted}`}>{step === 1 ? "1 of 2: Journey Details" : "2 of 2: Routines"}</p>
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3].map((item) => (
          <span key={item} className={`h-1.5 flex-1 rounded-full ${item <= step ? "bg-[#E22C69]" : "bg-[#F0D5DC]"}`} />
        ))}
      </div>
      {step === 1 ? (
        <>
      <Label text="Journey Name *">
        <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className={field} placeholder="Journey name" />
      </Label>
      <Label text="Goal *">
        <input value={goal} maxLength={160} onChange={(e) => setGoal(e.target.value)} className={field} />
      </Label>
      <Label text="Duration *">
        <select value={customDuration ? "custom" : duration} onChange={(e) => { setCustomDuration(e.target.value === "custom"); if (e.target.value !== "custom") { setDuration(e.target.value); setScheduleOpen(true); } }} className={field}>
          {[7, 14, 21, 28, 30, 60, 90].map((days) => (
            <option key={days} value={String(days)}>{days} days</option>
          ))}
          <option value="custom">Custom number of days</option>
        </select>
      </Label>
      {customDuration && <input aria-label="Custom duration in days" type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} className={field} />}
      <button type="button" onClick={() => setScheduleOpen(true)} disabled={!positiveDays(duration)} className={field}>{start ? `Starts ${start} · Ends ${end || calculatedEnd(start)}` : "Choose start date"}</button>
      {scheduleOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-5"><section role="dialog" aria-label="Choose start date" className="w-full max-w-sm space-y-3 rounded-2xl bg-[#FFF7F8] p-5 text-[#280B16]">
        <h3 className="font-bold">When should it start?</h3>
        <div className="flex gap-2">{(["today", "tomorrow", "other"] as const).map((choice) => <Chip key={choice} selected={dateChoice === choice} onClick={() => setDateChoice(choice)}>{choice === "other" ? "Other day" : choice === "today" ? "Today" : "Tomorrow"}</Chip>)}</div>
        {dateChoice === "other" && <input type="date" min={dayAt(0)} value={start} onChange={(e) => setStart(e.target.value)} className={field} />}
        <p className="text-sm">{chosenStart} → {calculatedEnd(chosenStart)}</p>
        <button type="button" disabled={!chosenStart || !positiveDays(duration)} onClick={() => { setStart(chosenStart); setEnd(calculatedEnd(chosenStart)); setScheduleOpen(false); }} className={circlePrimary}>OK</button>
        <button type="button" onClick={() => setScheduleOpen(false)}>Cancel</button>
      </section></div>}
      <CoverPicker file={cover} hasCover={Boolean(journey?.cover_path)} onPick={setCover} />
        </>
      ) : null}
      {step === 2 ? (
        <>
      <Label text="Description">
        <textarea value={description} maxLength={600} rows={3} onChange={(e) => setDescription(e.target.value)} className={`${field} py-2`} />
      </Label>
      <Label text="Start date">
        <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={field} />
      </Label>
      <Label text="End date (optional, otherwise start plus duration)">
        <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={field} />
      </Label>
        </>
      ) : null}
      {step === 3 ? (
        <>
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
        <button type="button" className="font-semibold text-[#B0194A]" onClick={() => setCreatingRoutine(true)}>+ Create a routine</button>
        <div className="flex flex-wrap gap-2">
          {[...routines, ...newRoutines].map((routine) => (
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
        </>
      ) : null}
    </FlowScreen>
  );
}

export function RoutineProgramForm({ circleId, onClose, onSaved }: FormProps) {
  const shelf = useUnmaskStore((s) => s.shelf);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("30");
  const [cover, setCover] = useState<File | null>(null);
  const [mode, setMode] = useState<"required" | "recommended" | "open">("open");
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [step, setStep] = useState(1);
  const { busy, error, submit } = useSubmit(onSaved, "Could not create the routine.");
  const problem = scheduleProblem(rows);
  const invalid = name.trim().length < 2 || Boolean(problem);
  const unused = shelf.filter((item) => !rows.some((row) => row.shelfItemId === item.id));

  const save = (publish: boolean) =>
    void submit(async () => {
      const coverPath = cover ? await uploadCircleMedia(circleId, cover, "image") : null;
      await createCircleRoutineProgram({
        circleId,
        name,
        description,
        durationDays: positiveDays(duration),
        participationMode: mode,
        status: publish ? "active" : "draft",
        coverPath,
        products: rows.map((row, index) => {
          const item = shelf.find((entry) => entry.id === row.shelfItemId);
          return {
            name: row.name,
            brand: row.brand,
            image: row.image,
            productId: item?.productId,
            variantId: item?.variantId,
            times: row.times,
            frequency: row.frequency,
            weekdays: row.frequency === "specific_days" ? row.weekdays : undefined,
            intervalDays: row.frequency === "custom" ? row.intervalDays : undefined,
            note: row.note || undefined,
            sectionKey: row.times.length === 2 ? "both" : row.times[0],
            frequencyType: row.frequency === "specific_days" ? "weekly" : row.frequency === "daily" ? "daily" : "interval",
            sortOrder: index,
          };
        }),
      });
    });

  return (
    <FlowScreen
      tone="sheet"
      title="Create Routine"
      onClose={onClose}
      onBack={step > 1 ? () => setStep(1) : undefined}
      footer={
        <>
          {error ? <ErrorNote message={error} /> : null}
          {problem ? <p className={`text-center text-[12px] ${muted}`}>{problem}</p> : null}
          {step === 1 ? (
            <button type="button" disabled={invalid} onClick={() => setStep(2)} className={circlePrimary}>
              Next →
            </button>
          ) : (
            <>
              <button type="button" disabled={busy || invalid} onClick={() => save(true)} className={circlePrimary}>
                {busy ? "Saving…" : "Publish routine"}
              </button>
              <button type="button" disabled={busy || invalid} onClick={() => save(false)} className="h-10 w-full text-[13px] font-semibold">
                Save as draft
              </button>
            </>
          )}
        </>
      }
    >
      <p className={`text-[12px] ${muted}`}>{step} of 2: {step === 1 ? "Routine Setup" : "Review"}</p>
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3].map((item) => (
          <span key={item} className={`h-1.5 flex-1 rounded-full ${item === 1 || (step === 2 && item === 2) ? "bg-[#E22C69]" : "bg-[#F0D5DC]"}`} />
        ))}
      </div>
      <Label text="Routine Name *">
        <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={field} placeholder="Routine name" />
      </Label>
      {step === 2 ? (
        <>
      <Label text="Description">
        <textarea value={description} maxLength={600} rows={2} onChange={(e) => setDescription(e.target.value)} className={`${field} py-2`} />
      </Label>
      <Label text="Duration (days)">
        <input type="number" min={1} max={365} value={duration} onChange={(e) => setDuration(e.target.value)} className={field} />
      </Label>
      <CoverPicker file={cover} onPick={setCover} />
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
        </>
      ) : null}
      <div className="space-y-2">
        <p className="text-[13px] font-semibold">Add Products *</p>
        <div className="flex gap-2 overflow-x-auto">
          {rows.map((row) => (
            <span key={row.shelfItemId} className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-[#FBE9EE]">
              {row.image ? <img src={row.image} alt="" className="h-full w-full object-cover" /> : null}
            </span>
          ))}
          <button type="button" onClick={() => openAddShelfModal()} className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-dashed border-[#E22C69] text-[24px] text-[#E22C69]">
            +
          </button>
        </div>
        <p className="text-[13px] font-semibold">Usage & Frequency (per product)</p>
        <ScheduleEditor rows={rows} onChange={setRows} />
        <div className="flex flex-wrap gap-2">
          {unused.map((item) => (
            <Chip
              key={item.id}
              selected={false}
              onClick={() =>
                setRows((current) => [
                  ...current,
                  {
                    shelfItemId: item.id,
                    name: item.productName,
                    brand: item.brand,
                    image: item.image,
                    times: ["morning"],
                    frequency: "daily",
                    weekdays: [],
                    intervalDays: 3,
                    note: "",
                  },
                ])
              }
            >
              + {item.productName}
            </Chip>
          ))}
        </div>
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
