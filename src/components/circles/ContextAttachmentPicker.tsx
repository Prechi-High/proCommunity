import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { findCatalogProducts } from "@/services/momentService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export type Attachments = {
  journeyId?: string;
  routineId?: string;
  productId?: string;
  shelfItemId?: string;
  activityId?: string;
};

export type AttachmentKind = "journey" | "routine" | "product" | "shelf" | "activity";
type Kind = AttachmentKind;
type Option = { id: string; label: string };

type Props = {
  value: Attachments;
  onChange: (value: Attachments) => void;
  kinds?: Kind[];
  focusKind?: Kind;
  activities?: Option[];
  /** Context already known from the screen, which cannot be removed here. */
  locked?: Kind[];
  onDone?: () => void;
};

const LABELS: Record<Kind, string> = {
  journey: "Journey",
  routine: "Routine",
  product: "Product",
  shelf: "Shelf",
  activity: "Activity",
};

const KEYS: Record<Kind, keyof Attachments> = {
  journey: "journeyId",
  routine: "routineId",
  product: "productId",
  shelf: "shelfItemId",
  activity: "activityId",
};

/** Reference picker shared by the Moment, question and experience composers. */
export function ContextAttachmentPicker({ value, onChange, kinds = ["journey", "routine", "product", "shelf"], focusKind, activities = [], locked = [], onDone }: Props) {
  const profileId = useUnmaskStore((s) => s.profile.id);
  const journeys = useUnmaskStore((s) => s.journeys).filter((journey) => journey.authorId === profileId);
  const routines = useUnmaskStore((s) => s.routines).filter((routine) => routine.creatorId === profileId);
  const shelf = useUnmaskStore((s) => s.shelf);
  const [open, setOpen] = useState<Kind | null>(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Option[]>([]);
  const [picked, setPicked] = useState<Option | null>(null);

  useEffect(() => {
    if (focusKind) setOpen(focusKind);
  }, [focusKind]);

  useEffect(() => {
    if (open !== "product" || query.trim().length < 2) {
      setFound([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      findCatalogProducts(query)
        .then((rows) => !cancelled && setFound(rows))
        .catch(() => !cancelled && setFound([]));
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const options: Record<Kind, Option[]> = {
    journey: journeys.map((journey) => ({ id: journey.id, label: journey.title })),
    routine: routines.map((routine) => ({ id: routine.id, label: routine.title })),
    product: found,
    shelf: shelf.map((item) => ({ id: item.id, label: `${item.brand} ${item.productName}` })),
    activity: activities,
  };

  const select = (kind: Kind, id: string | undefined) => {
    const next = { ...value, [KEYS[kind]]: id };
    if (kind === "product") setPicked(found.find((option) => option.id === id) ?? null);
    // A Shelf item stands for its product too, so the Moment can link to it.
    if (kind === "shelf") next.productId = shelf.find((item) => item.id === id)?.productId;
    onChange(next);
    setOpen(null);
    onDone?.();
  };

  const nameOf = (kind: Kind, id: string) =>
    options[kind].find((option) => option.id === id)?.label ?? (picked?.id === id ? picked.label : LABELS[kind]);
  const attached = kinds.filter((kind) => value[KEYS[kind]] && !(kind === "product" && value.shelfItemId));
  const selectableKinds = focusKind ? kinds.filter((kind) => kind === focusKind) : kinds;

  return (
    <div className="space-y-3">
      {attached.length ? (
        <div className="space-y-2">
          {attached.map((kind) => (
            <div key={kind} className="flex items-center gap-3 rounded-2xl bg-[#FDDCE5] p-2.5 text-[#2A0A1A]">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[13px] font-bold text-[#E22C69]">{LABELS[kind].charAt(0)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold">{nameOf(kind, value[KEYS[kind]]!)}</span>
                <span className="block text-[12px] text-[#2A0A1A]/70">{LABELS[kind]}</span>
              </span>
              {locked.includes(kind) ? null : (
                <button type="button" aria-label={`Remove ${LABELS[kind]}`} onClick={() => select(kind, undefined)} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10">
                  <X size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        {selectableKinds
          .filter((kind) => !value[KEYS[kind]])
          .map((kind) => (
            <button
              key={kind}
              type="button"
              aria-expanded={open === kind}
              onClick={() => setOpen(open === kind ? null : kind)}
              className={`h-9 rounded-full border px-3 text-[12px] font-semibold ${open === kind ? "border-[#FF4FA0] bg-[#FF4FA0]/15 text-white" : "border-white/15 text-white/80"}`}
            >
              + {LABELS[kind]}
            </button>
          ))}
      </div>
      {open === "product" ? (
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search products"
          aria-label="Search products"
          className="h-11 w-full rounded-2xl border border-white/15 bg-transparent px-3 text-[14px] outline-none"
        />
      ) : null}
      {open ? (
        <div className="max-h-44 space-y-1 overflow-y-auto rounded-2xl border border-white/10 bg-white/5 p-1">
          {options[open].length === 0 ? (
            <p className="px-3 py-2 text-[12px] text-white/55">{open === "product" ? "Type at least two letters." : "Nothing to attach yet."}</p>
          ) : null}
          {options[open].map((option) => (
            <button key={option.id} type="button" onClick={() => select(open, option.id)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[14px] hover:bg-white/10">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[12px] font-bold">{option.label.charAt(0)}</span>
              <span className="truncate">{option.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
