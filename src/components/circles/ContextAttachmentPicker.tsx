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

type Kind = "journey" | "routine" | "product" | "shelf" | "activity";
type Option = { id: string; label: string };

type Props = {
  value: Attachments;
  onChange: (value: Attachments) => void;
  kinds?: Kind[];
  activities?: Option[];
  /** Context already known from the screen, which cannot be removed here. */
  locked?: Kind[];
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
export function ContextAttachmentPicker({ value, onChange, kinds = ["journey", "routine", "product", "shelf"], activities = [], locked = [] }: Props) {
  const profileId = useUnmaskStore((s) => s.profile.id);
  const journeys = useUnmaskStore((s) => s.journeys).filter((journey) => journey.authorId === profileId);
  const routines = useUnmaskStore((s) => s.routines).filter((routine) => routine.creatorId === profileId);
  const shelf = useUnmaskStore((s) => s.shelf);
  const [open, setOpen] = useState<Kind | null>(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Option[]>([]);
  const [picked, setPicked] = useState<Option | null>(null);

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
  };

  const nameOf = (kind: Kind, id: string) =>
    options[kind].find((option) => option.id === id)?.label ?? (picked?.id === id ? picked.label : LABELS[kind]);
  const attached = kinds.filter((kind) => value[KEYS[kind]] && !(kind === "product" && value.shelfItemId));

  return (
    <div className="space-y-2">
      <p className="text-[12px] font-semibold">Add context</p>
      {attached.length ? (
        <div className="flex flex-wrap gap-2">
          {attached.map((kind) => (
            <span key={kind} className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#FBE9EE] py-1 pl-3 pr-1 text-[12px] font-semibold text-[#8B1E3C] dark:bg-[#211216] dark:text-[#F0A6B8]">
              <span className="truncate">{nameOf(kind, value[KEYS[kind]]!)}</span>
              {locked.includes(kind) ? (
                <span className="w-2" />
              ) : (
                <button type="button" aria-label={`Remove ${LABELS[kind]}`} onClick={() => select(kind, undefined)} className="flex h-6 w-6 items-center justify-center">
                  <X size={13} />
                </button>
              )}
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {kinds
          .filter((kind) => !value[KEYS[kind]])
          .map((kind) => (
            <button
              key={kind}
              type="button"
              aria-expanded={open === kind}
              onClick={() => setOpen(open === kind ? null : kind)}
              className={`h-9 rounded-full border px-3 text-[12px] font-semibold ${open === kind ? "border-[#B0194A]" : "border-[#EFE2E2] dark:border-[#261C1F]"}`}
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
          className="h-10 w-full rounded-xl border border-[#EFE2E2] bg-transparent px-3 text-[13px] dark:border-[#261C1F]"
        />
      ) : null}
      {open ? (
        <ul className="max-h-40 overflow-y-auto rounded-2xl border border-[#EFE2E2] dark:border-[#261C1F]">
          {options[open].length === 0 ? (
            <li className="px-3 py-2 text-[12px] text-[#6B575A]">{open === "product" ? "Type at least two letters." : "Nothing to attach yet."}</li>
          ) : null}
          {options[open].map((option) => (
            <li key={option.id}>
              <button type="button" onClick={() => select(open, option.id)} className="block w-full truncate px-3 py-2 text-left text-[13px]">
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
