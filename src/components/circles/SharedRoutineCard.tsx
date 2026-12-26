import { useEffect, useState } from "react";
import { SafeImage } from "@/components/ui/Primitives";
import { Chip, ErrorNote, card, field, muted, primaryButton, secondaryButton } from "@/components/routine/routineUi";
import {
  getSharedRoutine,
  planSummary,
  respondRoutineSuggestion,
  suggestRoutineChanges,
  type PlanItem,
  type SharedRoutine,
} from "@/services/routineSuggestionService";
import { routineErrorMessage } from "@/services/routineLifecycleService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function SharedRoutineCard({ contentId, canSuggest = false }: { contentId: string; canSuggest?: boolean }) {
  const profileId = useUnmaskStore((s) => s.profile.id);
  const [shared, setShared] = useState<SharedRoutine | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PlanItem[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = () =>
    getSharedRoutine(contentId)
      .then(setShared)
      .catch((err) => setError(routineErrorMessage(err, "Could not load the shared routine.")));

  useEffect(() => {
    void load();
  }, [contentId]);

  if (!shared && !error) return null;
  if (!shared) return <ErrorNote message={error ?? "Routine unavailable"} />;

  const mine = shared.ownerId === profileId;
  const pending = shared.suggestion?.status === "pending" ? shared.suggestion : null;

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
      setEditing(false);
      setMessage(done);
    } catch (err) {
      setError(routineErrorMessage(err, "That change did not save."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${card} mt-3 space-y-2`}>
      <p className="text-[13px] font-bold">Shared routine · {shared.name}</p>
      <p className={`text-[12px] ${muted}`}>The plan only. Check-ins, notes and photos stay private.</p>
      <ol className="space-y-1.5">
        {shared.items.map((item, index) => (
          <li key={`${item.variantId ?? item.name}-${index}`} className="flex items-center gap-2">
            <SafeImage src={item.image} alt="" className="h-9 w-9 rounded-lg object-cover" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold">{item.name}</span>
              <span className={`block truncate text-[11px] ${muted}`}>
                {index + 1}. {planSummary(item)}
                {item.note ? ` · ${item.note}` : ""}
              </span>
            </span>
          </li>
        ))}
      </ol>

      {pending ? (
        <div className="space-y-2 rounded-2xl bg-[#FFF6F8] p-3 dark:bg-[#1B1316]">
          <p className="text-[13px] font-semibold">Suggested rearrangement</p>
          {pending.note ? <p className="text-[13px]">{pending.note}</p> : null}
          <ol className="space-y-1 text-[12px]">
            {pending.items.map((item, index) => (
              <li key={`${item.variantId ?? item.name}-${index}`}>
                {index + 1}. {item.name} · {planSummary(item)}
              </li>
            ))}
          </ol>
          {mine ? (
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void run(() => respondRoutineSuggestion(pending.id, true), "Your routine was updated.")} className={primaryButton}>
                Accept
              </button>
              <button type="button" disabled={busy} onClick={() => void run(() => respondRoutineSuggestion(pending.id, false), "Suggestion declined.")} className={secondaryButton}>
                Decline
              </button>
            </div>
          ) : (
            <p className={`text-[12px] ${muted}`}>Waiting for the member to accept or decline.</p>
          )}
        </div>
      ) : null}

      {canSuggest && !mine && !editing ? (
        <button
          type="button"
          className={secondaryButton}
          onClick={() => {
            setDraft(shared.items.map((item) => ({ ...item, shelfItemId: null })));
            setNote("");
            setEditing(true);
          }}
        >
          Suggest a rearrangement
        </button>
      ) : null}

      {editing ? (
        <div className="space-y-2">
          {draft.map((item, index) => (
            <div key={`${item.variantId ?? item.name}-${index}`} className="space-y-2 rounded-2xl border border-[#EFE2E2] p-2 dark:border-[#261C1F]">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[13px] font-semibold">{item.name}</p>
                <div className="flex gap-1">
                  <button type="button" aria-label={`Move ${item.name} up`} disabled={index === 0} onClick={() => setDraft(move(draft, index, -1))}>
                    Up
                  </button>
                  <button type="button" aria-label={`Move ${item.name} down`} disabled={index === draft.length - 1} onClick={() => setDraft(move(draft, index, 1))}>
                    Down
                  </button>
                  <button type="button" aria-label={`Remove ${item.name}`} onClick={() => setDraft(draft.filter((_, i) => i !== index))}>
                    Remove
                  </button>
                </div>
              </div>
              <div className="flex gap-2">
                {(["morning", "night"] as const).map((time) => (
                  <Chip
                    key={time}
                    selected={item.times.includes(time)}
                    onClick={() =>
                      setDraft(
                        draft.map((row, i) => {
                          if (i !== index) return row;
                          const next = row.times.includes(time) ? row.times.filter((value) => value !== time) : [...row.times, time];
                          return { ...row, times: next.length ? next : row.times };
                        }),
                      )
                    }
                  >
                    {time === "morning" ? "AM" : "PM"}
                  </Chip>
                ))}
              </div>
              <select
                aria-label={`How often to use ${item.name}`}
                value={item.frequency}
                onChange={(event) =>
                  setDraft(draft.map((row, i) => (i === index ? { ...row, frequency: event.target.value as PlanItem["frequency"] } : row)))
                }
                className={field}
              >
                <option value="daily">Daily</option>
                <option value="every_other_day">Every other day</option>
                <option value="specific_days">Specific days</option>
                <option value="custom">Custom</option>
              </select>
              {item.frequency === "specific_days" ? (
                <div className="flex flex-wrap gap-1">
                  {WEEKDAYS.map((label, day) => (
                    <Chip
                      key={label}
                      selected={item.weekdays.includes(day)}
                      onClick={() =>
                        setDraft(
                          draft.map((row, i) =>
                            i === index
                              ? {
                                  ...row,
                                  weekdays: row.weekdays.includes(day) ? row.weekdays.filter((value) => value !== day) : [...row.weekdays, day].sort(),
                                }
                              : row,
                          ),
                        )
                      }
                    >
                      {label}
                    </Chip>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
          <textarea value={note} maxLength={400} onChange={(event) => setNote(event.target.value)} placeholder="Why this order works better" aria-label="Suggestion note" className={`${field} py-2`} rows={2} />
          <button
            type="button"
            disabled={busy || draft.length === 0}
            onClick={() => void run(() => suggestRoutineChanges(contentId, draft, note), "Suggestion sent.")}
            className={primaryButton}
          >
            {busy ? "Sending…" : "Send suggestion"}
          </button>
          <button type="button" onClick={() => setEditing(false)} className="h-10 w-full text-[13px] font-semibold">
            Cancel
          </button>
        </div>
      ) : null}

      {message ? <p role="status" className="text-[12px] font-semibold text-[#B0194A]">{message}</p> : null}
      {error ? <ErrorNote message={error} /> : null}
    </div>
  );
}

function move(items: PlanItem[], index: number, delta: number): PlanItem[] {
  const next = [...items];
  const [row] = next.splice(index, 1);
  next.splice(index + delta, 0, row);
  return next;
}
