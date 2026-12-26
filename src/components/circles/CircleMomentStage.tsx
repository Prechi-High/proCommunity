import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Pin, Play, X } from "lucide-react";
import { searchProducts } from "@/services/catalogService";
import {
  addAttachedComment,
  attachMomentCard,
  listMyProgressPhotos,
  loadMomentThread,
  offerCommentRoutine,
  pinCircleMoment,
  pinMomentComment,
  respondCommentRoutine,
  type MomentAttachKind,
  type MomentThread,
  type RoutineOfferItem,
  type ThreadComment,
} from "@/services/circleMomentThreadService";
import { type CircleJourneyProgram, type CircleMoment } from "@/services/circleProgramService";
import { refreshStoreRoutines } from "@/components/routine/routineUi";
import { createPersonalRoutine, routineErrorMessage, setRoutineState } from "@/services/routineLifecycleService";
import { loadShelf } from "@/services/shelfService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Product, ShelfItem } from "@/types/unmask";

type Tab = "comments" | "updates" | "questions";

function ago(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export function CircleMomentStage({
  circleId,
  moment,
  ownerId,
  canManage,
  isMember,
  journeys,
  onClose,
  onOpenJourney,
}: {
  circleId: string;
  moment: CircleMoment;
  ownerId: string;
  canManage: boolean;
  isMember: boolean;
  journeys: CircleJourneyProgram[];
  onClose: () => void;
  onOpenJourney: (journeyId: string) => void;
}) {
  const profileId = useUnmaskStore((s) => s.profile.id);
  const routines = useUnmaskStore((s) => s.routines);
  const media = moment.media[0];
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState<string | null>(null);
  const [thread, setThread] = useState<MomentThread | null>(null);
  const [tab, setTab] = useState<Tab>("comments");
  const [sheet, setSheet] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [attach, setAttach] = useState<{ kind: MomentAttachKind; journeyId?: string; routineId?: string; productId?: string; photoId?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [replyTo, setReplyTo] = useState<ThreadComment | null>(null);
  const [offerFor, setOfferFor] = useState<ThreadComment | null>(null);
  const [attachJourney, setAttachJourney] = useState(false);

  const reload = () =>
    loadMomentThread(moment.id)
      .then(setThread)
      .catch((err) => setError(routineErrorMessage(err, "Could not load this video.")));

  useEffect(() => {
    void reload();
  }, [moment.id]);

  const card = thread?.moment;
  const journey = journeys.find((item) => item.id === (card?.circleJourneyId ?? moment.circle_journey_id));
  const comments = thread?.comments ?? [];
  const creator = moment.author_id === ownerId;

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(routineErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] mx-auto flex max-w-[480px] flex-col bg-[#14060A] text-white">
      <div className="relative min-h-0 flex-1">
        {media?.media_type === "video" ? (
          <video
            src={media.url}
            playsInline
            controls={playing}
            className="h-full w-full object-cover"
            onLoadedMetadata={(event) => {
              const seconds = Math.round(event.currentTarget.duration || 0);
              setDuration(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
            }}
            onPlay={() => setPlaying(true)}
          />
        ) : media ? (
          <img src={media.url} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center px-8 text-center text-[18px]">{moment.body}</div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40" />
        <button type="button" aria-label="Close" onClick={onClose} className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/40">
          <X size={18} />
        </button>
        {media?.media_type === "video" && !playing ? (
          <button
            type="button"
            aria-label="Play"
            onClick={(event) => {
              const video = event.currentTarget.parentElement?.querySelector("video");
              void video?.play();
              setPlaying(true);
            }}
            className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#2A060D]"
          >
            <Play size={26} fill="currentColor" />
          </button>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 space-y-3 p-4">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-black/45 px-3 py-1 text-[11px] font-semibold">
              {creator ? "Creator Post" : "Member Post"} · {ago(moment.created_at)}
            </span>
            {duration ? <span className="rounded-full bg-black/45 px-2 py-1 text-[11px]">{duration}</span> : null}
            {moment.pinned_at || card?.pinnedAt ? <span className="text-[11px] font-semibold text-[#FFA5C7]">Pinned</span> : null}
          </div>
          <p className="text-[18px] font-bold leading-tight">{moment.body || moment.authorName}</p>
          {journey ? (
            <button
              type="button"
              onClick={() => onOpenJourney(journey.id)}
              className="flex w-full items-center gap-3 rounded-[18px] bg-[#A71846] px-3 py-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-bold">{card?.journeyTitle ?? journey.title}</span>
                <span className="block text-[12px] text-white/80">
                  {card?.journeyDay
                    ? `Day ${card.journeyDay}${card.journeyDays ? ` of ${card.journeyDays}` : ""}`
                    : journey.target_value
                      ? `${journey.target_value} days`
                      : "Ongoing"}
                  {` · ${card?.journeyParticipants ?? 0} participating`}
                </span>
              </span>
              <ChevronRight size={18} />
            </button>
          ) : card?.routineName || card?.productName ? (
            <p className="rounded-[18px] bg-white/10 px-3 py-3 text-[13px]">{card.routineName || card.productName}</p>
          ) : null}
          <div className="flex gap-2">
            <button type="button" onClick={() => setSheet(true)} className="h-11 flex-1 rounded-full bg-white text-[13px] font-semibold text-[#2A060D]">
              Comments{comments.length ? ` · ${comments.length}` : ""}
            </button>
            {canManage ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    void run(async () => {
                      await pinCircleMoment(moment.id, !(card?.pinnedAt || moment.pinned_at));
                      await reload();
                    }, "Could not pin this video.")
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15"
                  aria-label="Pin video"
                >
                  <Pin size={16} />
                </button>
                <button type="button" onClick={() => setAttachJourney(true)} className="h-11 rounded-full bg-white/15 px-3 text-[12px] font-semibold">
                  Attach
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {sheet ? (
        <div className="absolute inset-0 z-10 flex flex-col bg-[#FBF7F6] text-[#22070B]">
          <div className="flex items-center justify-between px-4 pt-4">
            <h2 className="text-[18px] font-bold">Comments</h2>
            <button type="button" aria-label="Close comments" onClick={() => setSheet(false)} className="flex h-10 w-10 items-center justify-center">
              <X size={18} />
            </button>
          </div>
          <div className="mt-2 flex gap-2 px-4">
            {(["comments", "updates", "questions"] as Tab[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`h-9 rounded-full px-3 text-[12px] font-semibold ${tab === item ? "bg-[#690719] text-white" : "bg-[#F4EEEE]"}`}
              >
                {item[0].toUpperCase() + item.slice(1)}
                {item === "comments" ? ` ${comments.length}` : ""}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {error ? <p className="text-[12px] text-[#8B1E3C]">{error}</p> : null}
            {tab !== "comments" ? (
              <p className="text-[13px] text-[#6B575A]">
                {tab === "updates" ? "Updates from this Circle appear on the Circle home." : "Questions from this Circle appear on the Circle home."}
              </p>
            ) : comments.length === 0 ? (
              <p className="text-[13px] text-[#6B575A]">No comments yet.</p>
            ) : (
              comments.map((comment) => (
                <CommentCard
                  key={comment.id}
                  comment={comment}
                  canManage={canManage}
                  profileId={profileId}
                  onReply={() => {
                    setReplyTo(comment);
                    setDraft("");
                  }}
                  onOffer={() => setOfferFor(comment)}
                  onPin={() =>
                    void run(async () => {
                      await pinMomentComment(comment.id, !comment.pinnedAt);
                      await reload();
                    }, "Could not pin this reply.")
                  }
                  onUse={() =>
                    void run(async () => {
                      if (!comment.offer) return;
                      await respondCommentRoutine(comment.id, true);
                      const shelf = await loadShelf(profileId);
                      const products = comment.offer.items
                        .map((item) => {
                          const match =
                            shelf.find((entry) => entry.id === item.shelfItemId) ??
                            shelf.find((entry) => entry.productName.toLowerCase() === item.name.toLowerCase());
                          return match
                            ? { shelfItemId: match.id, times: item.times, frequency: "daily" as const }
                            : null;
                        })
                        .filter((item): item is { shelfItemId: string; times: Array<"morning" | "night">; frequency: "daily" } => Boolean(item));
                      if (!products.length) throw new Error("Add the suggested products to your shelf, then use this routine.");
                      const id = await createPersonalRoutine({
                        name: comment.offer.name,
                        routineType: "ongoing",
                        products,
                      });
                      await setRoutineState(id, "start");
                      await refreshStoreRoutines();
                      await reload();
                    }, "Could not start this routine.")
                  }
                  onOpenJourney={onOpenJourney}
                />
              ))
            )}
          </div>
          {isMember ? (
            <div className="border-t border-[#F0E2E5] bg-white p-3">
              {attach ? (
                <p className="mb-2 text-[12px] font-semibold text-[#B0194A]">
                  Attached {attach.kind}
                  <button type="button" className="ml-2 underline" onClick={() => setAttach(null)}>
                    Remove
                  </button>
                </p>
              ) : null}
              {replyTo ? <p className="mb-2 text-[12px] text-[#6B575A]">Replying to {replyTo.authorName}</p> : null}
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Add to your comment" onClick={() => setAttachOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FBE9EE] text-[22px] text-[#B0194A]">
                  +
                </button>
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Add a comment"
                  className="h-11 flex-1 rounded-full bg-[#F4EEEE] px-4 text-[14px] outline-none"
                />
                <button
                  type="button"
                  disabled={busy || !draft.trim()}
                  onClick={() =>
                    void run(async () => {
                      await addAttachedComment({
                        momentId: moment.id,
                        body: draft.trim(),
                        parentId: replyTo?.id ?? null,
                        attachKind: attach?.kind ?? null,
                        circleJourneyId: attach?.journeyId ?? null,
                        routineId: attach?.routineId ?? null,
                        productId: attach?.productId ?? null,
                        progressPhotoId: attach?.photoId ?? null,
                      });
                      setDraft("");
                      setAttach(null);
                      setReplyTo(null);
                      await reload();
                    }, "Could not post that comment.")
                  }
                  className="h-11 rounded-full bg-[#690719] px-4 text-[13px] font-semibold text-white disabled:opacity-40"
                >
                  Post
                </button>
              </div>
            </div>
          ) : (
            <p className="p-4 text-[13px] text-[#6B575A]">Join the Circle to comment.</p>
          )}
        </div>
      ) : null}

      {attachOpen ? (
        <AttachSheet
          profileId={profileId}
          routines={routines.map((routine) => ({ id: routine.id, name: routine.title }))}
          journeys={journeys}
          onClose={() => setAttachOpen(false)}
          onAttach={(next) => {
            setAttach(next);
            setAttachOpen(false);
          }}
        />
      ) : null}

      {offerFor ? (
        <OfferSheet
          comment={offerFor}
          onClose={() => setOfferFor(null)}
          onSend={(items, note, name) =>
            void run(async () => {
              await offerCommentRoutine(offerFor.id, items, note, name);
              setOfferFor(null);
              await reload();
            }, "Could not send that routine.")
          }
        />
      ) : null}

      {attachJourney ? (
        <JourneyAttach
          journeys={journeys}
          onClose={() => setAttachJourney(false)}
          onPick={(journeyId) =>
            void run(async () => {
              await attachMomentCard(moment.id, journeyId);
              setAttachJourney(false);
              await reload();
            }, "Could not attach that journey.")
          }
        />
      ) : null}
    </div>
  );
}

function CommentCard({
  comment,
  canManage,
  profileId,
  onReply,
  onOffer,
  onPin,
  onUse,
  onOpenJourney,
}: {
  comment: ThreadComment;
  canManage: boolean;
  profileId: string;
  onReply: () => void;
  onOffer: () => void;
  onPin: () => void;
  onUse: () => void;
  onOpenJourney: (id: string) => void;
}) {
  return (
    <article className={`rounded-[18px] bg-white p-3 ${comment.parentId ? "ml-4" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-bold">
          {comment.authorName}
          {comment.pinnedAt ? <span className="ml-2 text-[11px] font-semibold text-[#B0194A]">Pinned</span> : null}
        </p>
        <span className="text-[11px] text-[#6B575A]">{ago(comment.createdAt)}</span>
      </div>
      <p className="mt-1 text-[14px]">{comment.body}</p>
      {comment.attachKind === "shelf" ? (
        <div className="mt-2 rounded-[14px] bg-[#FBF7F6] p-2">
          <p className="text-[12px] font-semibold">My Shelf ({comment.shelf.length})</p>
          <div className="mt-2 flex gap-2 overflow-x-auto">
            {comment.shelf.map((item) => (
              <span key={item.id} className="w-14 shrink-0 text-center text-[10px]">
                {item.image ? <img src={item.image} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <span className="block h-14 w-14 rounded-xl bg-[#F4EEEE]" />}
                <span className="mt-1 block truncate">{item.name}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}
      {comment.attachKind === "progress" && comment.progressUrl ? (
        <img src={comment.progressUrl} alt="" className="mt-2 max-h-48 w-full rounded-[14px] object-cover" />
      ) : null}
      {comment.attachKind === "journey" && comment.circleJourneyId ? (
        <button type="button" onClick={() => onOpenJourney(comment.circleJourneyId as string)} className="mt-2 flex w-full items-center justify-between rounded-[14px] bg-[#FBE9EE] px-3 py-2 text-left text-[13px] font-semibold text-[#B0194A]">
          {comment.journeyTitle ?? "Journey"}
          <ChevronRight size={16} />
        </button>
      ) : null}
      {comment.attachKind === "routine" ? <p className="mt-2 rounded-[14px] bg-[#FBE9EE] px-3 py-2 text-[13px] font-semibold text-[#B0194A]">{comment.routineName ?? "Routine"}</p> : null}
      {comment.attachKind === "product" ? <p className="mt-2 rounded-[14px] bg-[#FBE9EE] px-3 py-2 text-[13px] font-semibold text-[#B0194A]">{comment.productName ?? "Product"}</p> : null}
      {comment.offer ? (
        <div className="mt-2 rounded-[16px] border border-[#F0E2E5] p-3">
          <p className="text-[13px] font-bold">{comment.offer.name}</p>
          {comment.offer.note ? <p className="mt-1 text-[12px] text-[#6B575A]">{comment.offer.note}</p> : null}
          <ul className="mt-2 space-y-1 text-[12px]">
            {comment.offer.items.map((item, index) => (
              <li key={`${item.name}-${index}`}>
                {item.name}
                {item.times.length ? ` · ${item.times.join(" & ")}` : ""}
              </li>
            ))}
          </ul>
          {comment.offer.forUser === profileId && comment.offerStatus === "pending" ? (
            <button type="button" onClick={onUse} className="mt-3 h-10 w-full rounded-full bg-[#690719] text-[13px] font-semibold text-white">
              Use This Routine
            </button>
          ) : comment.offerStatus ? (
            <p className="mt-2 text-[12px] font-semibold text-[#B0194A]">{comment.offerStatus === "accepted" ? "Routine started" : comment.offerStatus === "declined" ? "Declined" : "Waiting"}</p>
          ) : null}
        </div>
      ) : null}
      <div className="mt-2 flex gap-3 text-[12px] font-semibold text-[#6B575A]">
        <button type="button" onClick={onReply}>
          Reply
        </button>
        {canManage ? (
          <>
            <button type="button" onClick={onOffer}>
              Review shelf
            </button>
            <button type="button" onClick={onPin}>
              {comment.pinnedAt ? "Unpin" : "Pin"}
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}

function AttachSheet({
  profileId,
  routines,
  journeys,
  onClose,
  onAttach,
}: {
  profileId: string;
  routines: Array<{ id: string; name: string }>;
  journeys: CircleJourneyProgram[];
  onClose: () => void;
  onAttach: (next: { kind: MomentAttachKind; journeyId?: string; routineId?: string; productId?: string; photoId?: string }) => void;
}) {
  const [kind, setKind] = useState<MomentAttachKind | null>(null);
  const [shelf, setShelf] = useState<ShelfItem[]>([]);
  const [photos, setPhotos] = useState<Array<{ id: string; url: string; routineDay: number | null }>>([]);
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [picked, setPicked] = useState<{ journeyId?: string; routineId?: string; productId?: string; photoId?: string }>({});

  useEffect(() => {
    void loadShelf(profileId).then(setShelf);
    void listMyProgressPhotos(profileId).then(setPhotos).catch(() => setPhotos([]));
  }, [profileId]);

  const options: Array<{ kind: MomentAttachKind; label: string }> = [
    { kind: "journey", label: "My Journey" },
    { kind: "routine", label: "My Routine" },
    { kind: "shelf", label: "My Shelf" },
    { kind: "product", label: "A Product" },
    { kind: "progress", label: "My Progress" },
  ];

  return (
    <div className="absolute inset-0 z-20 flex items-end bg-black/40">
      <div className="max-h-[86%] w-full overflow-y-auto rounded-t-[28px] bg-white p-5 text-[#22070B]">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-bold">Add to Your Comment</h3>
          <button type="button" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="mt-4 space-y-2">
          {options.map((option) => (
            <button
              key={option.kind}
              type="button"
              onClick={() => setKind(option.kind)}
              className={`flex h-12 w-full items-center rounded-2xl px-4 text-left text-[14px] font-semibold ${kind === option.kind ? "bg-[#690719] text-white" : "bg-[#F4EEEE]"}`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {kind === "journey" ? (
          <div className="mt-3 space-y-2">
            {journeys.map((journey) => (
              <button key={journey.id} type="button" onClick={() => setPicked({ journeyId: journey.id })} className={`block w-full rounded-2xl px-3 py-2 text-left text-[13px] ${picked.journeyId === journey.id ? "bg-[#FBE9EE]" : "bg-[#FBF7F6]"}`}>
                {journey.title}
              </button>
            ))}
          </div>
        ) : null}
        {kind === "routine" ? (
          <div className="mt-3 space-y-2">
            {routines.length === 0 ? <p className="text-[13px] text-[#6B575A]">You have no routine yet.</p> : null}
            {routines.map((routine) => (
              <button key={routine.id} type="button" onClick={() => setPicked({ routineId: routine.id })} className={`block w-full rounded-2xl px-3 py-2 text-left text-[13px] ${picked.routineId === routine.id ? "bg-[#FBE9EE]" : "bg-[#FBF7F6]"}`}>
                {routine.name}
              </button>
            ))}
          </div>
        ) : null}
        {kind === "shelf" ? <p className="mt-3 text-[13px] text-[#6B575A]">Your current shelf ({shelf.length}) will be attached.</p> : null}
        {kind === "product" ? (
          <div className="mt-3">
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                void searchProducts(event.target.value).then(setProducts).catch(() => setProducts([]));
              }}
              placeholder="Search products"
              className="h-11 w-full rounded-full bg-[#F4EEEE] px-4 text-[14px] outline-none"
            />
            <div className="mt-2 space-y-2">
              {products.slice(0, 8).map((product) => (
                <button key={product.id} type="button" onClick={() => setPicked({ productId: product.id })} className={`block w-full rounded-2xl px-3 py-2 text-left text-[13px] ${picked.productId === product.id ? "bg-[#FBE9EE]" : "bg-[#FBF7F6]"}`}>
                  {product.name}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {kind === "progress" ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {photos.length === 0 ? <p className="col-span-3 text-[13px] text-[#6B575A]">No progress photos yet.</p> : null}
            {photos.map((photo) => (
              <button key={photo.id} type="button" onClick={() => setPicked({ photoId: photo.id })} className={`overflow-hidden rounded-xl ${picked.photoId === photo.id ? "ring-2 ring-[#B0194A]" : ""}`}>
                <img src={photo.url} alt="" className="h-20 w-full object-cover" />
              </button>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          disabled={!kind || (kind === "journey" && !picked.journeyId) || (kind === "routine" && !picked.routineId) || (kind === "product" && !picked.productId) || (kind === "progress" && !picked.photoId) || (kind === "shelf" && shelf.length === 0)}
          onClick={() => kind && onAttach({ kind, ...picked })}
          className="mt-4 h-12 w-full rounded-full bg-[#690719] text-[14px] font-semibold text-white disabled:opacity-40"
        >
          Attach & Continue
        </button>
      </div>
    </div>
  );
}

function OfferSheet({
  comment,
  onClose,
  onSend,
}: {
  comment: ThreadComment;
  onClose: () => void;
  onSend: (items: RoutineOfferItem[], note: string, name: string) => void;
}) {
  const shelf = comment.shelf;
  const [selected, setSelected] = useState<string[]>(shelf.map((item) => item.id));
  const [note, setNote] = useState("");
  const items = useMemo(
    () =>
      shelf
        .filter((item) => selected.includes(item.id))
        .map((item) => ({ shelfItemId: item.id, name: item.name, brand: item.brand, image: item.image, times: ["morning", "night"] as Array<"morning" | "night"> })),
    [shelf, selected],
  );

  return (
    <div className="absolute inset-0 z-20 flex items-end bg-black/40">
      <div className="max-h-[86%] w-full overflow-y-auto rounded-t-[28px] bg-white p-5 text-[#22070B]">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-bold">Tailored routine</h3>
          <button type="button" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p className="mt-2 text-[13px] text-[#6B575A]">
          {shelf.length ? `${comment.authorName}'s shelf` : "This comment has no shelf attached. Ask them to attach My Shelf, or reply in the thread."}
        </p>
        <div className="mt-3 space-y-2">
          {shelf.map((item) => (
            <label key={item.id} className="flex items-center gap-2 rounded-2xl bg-[#FBF7F6] px-3 py-2 text-[13px]">
              <input
                type="checkbox"
                checked={selected.includes(item.id)}
                onChange={() => setSelected((current) => (current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id]))}
              />
              {item.name}
            </label>
          ))}
        </div>
        <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Note for this member" className="mt-3 h-20 w-full rounded-2xl bg-[#F4EEEE] p-3 text-[14px] outline-none" />
        <button
          type="button"
          disabled={items.length === 0}
          onClick={() => onSend(items, note, "Custom routine")}
          className="mt-3 h-12 w-full rounded-full bg-[#690719] text-[14px] font-semibold text-white disabled:opacity-40"
        >
          Send routine
        </button>
      </div>
    </div>
  );
}

function JourneyAttach({
  journeys,
  onClose,
  onPick,
}: {
  journeys: CircleJourneyProgram[];
  onClose: () => void;
  onPick: (id: string) => void;
}) {
  return (
    <div className="absolute inset-0 z-20 flex items-end bg-black/40">
      <div className="w-full rounded-t-[28px] bg-white p-5 text-[#22070B]">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-bold">Attach a journey</h3>
          <button type="button" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {journeys.map((journey) => (
            <button key={journey.id} type="button" onClick={() => onPick(journey.id)} className="block w-full rounded-2xl bg-[#F4EEEE] px-3 py-3 text-left text-[14px] font-semibold">
              {journey.title}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
