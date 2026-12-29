import { useEffect, useMemo, useRef, useState } from "react";
import { AtSign, ChevronLeft, ChevronRight, Image as ImageIcon, Layers, Link2, Package, Send, Smile, Tag, TrendingUp, UserRound, Video, X } from "lucide-react";
import { ContextAttachmentPicker, type Attachments, type AttachmentKind } from "@/components/circles/ContextAttachmentPicker";
import type { CircleComposerContentType } from "@/types/unmask";
import { publishCircleContent } from "@/services/circleService";
import { compressMedia } from "@/lib/mediaCompress";
import { getCircleIdentity, uploadCircleMedia, signedCircleMediaUrl, type CircleIdentity } from "@/services/circleProgramService";
import { supabase } from "@/services/authClient";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { saveCommunityPost, searchTagTargets, type TagSearchHit, type TagWriteInput } from "@/services/communityPostService";
import { isUuidId } from "@/lib/circleCompat";

type MediaDraft = { id: string; file: File; preview: string };

type Props = {
  open: boolean;
  onClose: () => void;
  onPublished?: (contentId?: string) => void;
};

const MAX_MEDIA_ASSETS = 10;

const TAGS: Array<{ id: string; label: string; type: CircleComposerContentType }> = [
  { id: "question", label: "#Question", type: "question" },
  { id: "experience", label: "#Experience", type: "experience" },
  { id: "update", label: "#Update", type: "experience" },
  { id: "progress", label: "#Progress", type: "experience" },
  { id: "tips", label: "#Tips", type: "experience" },
];

export function CircleContentComposerSheet(props: Props) {
  const ctx = useUnmaskStore((s) => s.circleComposerContext);
  if (!props.open || !ctx) return null;
  return <CircleContentComposerSheetContent {...props} />;
}

function CircleContentComposerSheetContent({ open, onClose, onPublished }: Props) {
  const ctx = useUnmaskStore((s) => s.circleComposerContext);
  const journeys = useUnmaskStore((s) => s.journeys);
  const refreshCommunityFeed = useUnmaskStore((s) => s.refreshCommunityFeed);
  const setPublishNotice = useUnmaskStore((s) => s.setPublishNotice);
  const routines = useUnmaskStore((s) => s.routines);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState<Attachments>({});
  const [mediaAssets, setMediaAssets] = useState<MediaDraft[]>([]);
  const [circle, setCircle] = useState<CircleIdentity | null>(null);
  const [circleLoading, setCircleLoading] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [tagOpen, setTagOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [focusKind, setFocusKind] = useState<AttachmentKind | undefined>();
  const [mentionMenuOpen, setMentionMenuOpen] = useState(false);
  const [userPickerOpen, setUserPickerOpen] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [userHits, setUserHits] = useState<TagSearchHit[]>([]);
  const [taggedUsers, setTaggedUsers] = useState<TagSearchHit[]>([]);
  const [userSearching, setUserSearching] = useState(false);
  const [communityPostId, setCommunityPostId] = useState<string | null>(null);
  const [circleContentId, setCircleContentId] = useState<string | null>(null);
  const [uploadedMediaIds, setUploadedMediaIds] = useState<Set<string>>(() => new Set());
  const [emojiOpen, setEmojiOpen] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const mediaAssetsRef = useRef<MediaDraft[]>([]);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const userSearchVersion = useRef(0);
  const lastComposerCircleId = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousDocumentOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousDocumentOverflow;
    };
  }, [open]);

  const type = useMemo(() => TAGS.find((item) => item.id === tag)?.type ?? ctx?.contentType ?? "experience", [tag, ctx]);
  const attached: Attachments = {
    journeyId: ctx?.journeyId,
    routineId: ctx?.routineId,
    productId: ctx?.productId,
    ...added,
  };
  const canPost = Boolean(title.trim() || body.trim() || mediaAssets.length);
  const selectedTag = TAGS.find((item) => item.id === tag);

  useEffect(() => {
    if (!ctx?.circleId) {
      setCircle(null);
      setAvatar(null);
      setCircleLoading(false);
      return;
    }
    let active = true;
    setCircleLoading(true);
    void getCircleIdentity(ctx.circleId)
      .then(async (row) => {
        const nextAvatar = row?.avatar_path || row?.cover_path ? await signedCircleMediaUrl(row.avatar_path || row.cover_path!) : null;
        if (!active) return;
        setCircle(row);
        setAvatar(nextAvatar);
      })
      .catch(() => {
        if (active) {
          setCircle(null);
          setAvatar(null);
        }
      })
      .finally(() => {
        if (active) setCircleLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ctx?.circleId]);

  useEffect(() => {
    const circleId = ctx?.circleId;
    if (!circleId) return;
    if (lastComposerCircleId.current && lastComposerCircleId.current !== circleId) {
      mediaAssetsRef.current.forEach((asset) => URL.revokeObjectURL(asset.preview));
      mediaAssetsRef.current = [];
      setTitle("");
      setBody("");
      setTag(null);
      setAdded({});
      setMediaAssets([]);
      setLink("");
      setLinkLabel("");
      setTaggedUsers([]);
      setCommunityPostId(null);
      setCircleContentId(null);
      setUploadedMediaIds(new Set());
      setMentionMenuOpen(false);
      setUserPickerOpen(false);
      setUserQuery("");
      setUserHits([]);
      setEmojiOpen(false);
      setAttachOpen(false);
      setFocusKind(undefined);
      setTagOpen(false);
      userSearchVersion.current += 1;
    }
    lastComposerCircleId.current = circleId;
  }, [ctx?.circleId]);

  useEffect(() => {
    const nextIds = new Set(mediaAssets.map((asset) => asset.id));
    for (const previous of mediaAssetsRef.current) {
      if (!nextIds.has(previous.id)) URL.revokeObjectURL(previous.preview);
    }
    mediaAssetsRef.current = mediaAssets;
  }, [mediaAssets]);

  useEffect(() => () => {
    mediaAssetsRef.current.forEach((asset) => URL.revokeObjectURL(asset.preview));
  }, []);

  useEffect(() => {
    if (!mentionMenuOpen && !userPickerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMentionMenuOpen(false);
      setUserPickerOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mentionMenuOpen, userPickerOpen]);

  if (!open || !ctx) return null;

  const onPick = async (files: FileList | null) => {
    if (!files?.length) return;
    const incoming = Array.from(files);
    const remaining = Math.max(0, MAX_MEDIA_ASSETS - mediaAssets.length);
    const selected = incoming.slice(0, remaining);
    const readyAssets = await Promise.all(selected.map(async (file) => {
      const compressed = file.type.startsWith("image/") ? await compressMedia(file).catch(() => null) : null;
      const ready = compressed?.file ?? file;
      return { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, file: ready, preview: URL.createObjectURL(ready) };
    }));
    setMediaAssets((current) => [...current, ...readyAssets]);
    if (incoming.length > remaining) setErr(`You can add up to ${MAX_MEDIA_ASSETS} media files per post.`);
  };

  const removeMedia = (id: string) => setMediaAssets((current) => current.filter((asset) => asset.id !== id));
  const clearMedia = () => setMediaAssets([]);

  const searchUsers = (value: string) => {
    setUserQuery(value);
    const version = ++userSearchVersion.current;
    if (value.trim().length < 2) {
      setUserHits([]);
      setUserSearching(false);
      return;
    }
    setUserSearching(true);
    void searchTagTargets("user", value, body)
      .then((rows) => {
        if (version === userSearchVersion.current) setUserHits(rows);
      })
      .catch(() => {
        if (version === userSearchVersion.current) setUserHits([]);
      })
      .finally(() => {
        if (version === userSearchVersion.current) setUserSearching(false);
      });
  };

  const insertTextAtCaret = (text: string) => {
    const editor = bodyRef.current;
    const start = editor?.selectionStart ?? body.length;
    const end = editor?.selectionEnd ?? body.length;
    const prefix = body.slice(0, start);
    const spacing = prefix && !/\s$/.test(prefix) ? " " : "";
    const next = `${prefix}${spacing}${text} ${body.slice(end)}`.slice(0, 2000);
    setBody(next);
    requestAnimationFrame(() => {
      const caret = Math.min(next.length, start + spacing.length + text.length + 1);
      editor?.focus();
      editor?.setSelectionRange(caret, caret);
    });
  };

  const chooseMentionTarget = (kind: "journey" | "routine" | "product" | "user") => {
    setMentionMenuOpen(false);
    if (kind === "user") {
      setUserPickerOpen(true);
      setUserQuery("");
      setUserHits([]);
      return;
    }
    setFocusKind(kind);
    setAttachOpen(true);
  };

  const handlePublish = async () => {
    const linkUrl = link.trim();
    let linkText = linkLabel.trim();
    if (linkUrl) {
      try {
        const parsed = new URL(linkUrl);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error();
      } catch {
        setErr("Enter a valid http or https link.");
        return;
      }
      if (!linkText) linkText = "Open link";
    }
    const text = [title.trim(), body.trim(), linkUrl ? `[${linkText}](${linkUrl})` : ""].filter(Boolean).join("\n\n");
    if (!text && !mediaAssets.length) return;
    setBusy(true);
    setErr(null);
    let homePostId: string | null = communityPostId;
    try {
      if ((type === "question" || type === "experience") && circle?.visibility === "public" && isUuidId(ctx.circleId)) {
        const tags: TagWriteInput[] = [
          { type: "circle", targetId: ctx.circleId },
          ...(attached.productId ? [{ type: "product" as const, targetId: attached.productId }] : []),
          ...taggedUsers.map((user) => ({ type: "user" as const, targetId: user.id })),
        ];
        const shareableJourney = attached.journeyId
          ? journeys.find((journey) => journey.id === attached.journeyId && journey.visibility === "public")
          : undefined;
        if (shareableJourney) tags.push({ type: "journey", targetId: shareableJourney.id });
        if (attached.routineId && supabase) {
          try {
            const { data: routine, error: routineError } = await supabase
              .from("routines")
              .select("id, visibility")
              .eq("id", attached.routineId)
              .maybeSingle();
            if (!routineError && routine && routine.visibility !== "private") {
              tags.push({ type: "routine", targetId: attached.routineId });
            }
          } catch {
            // The Circle attachment is still published below; a private or unavailable routine
            // should not prevent its Home copy from syncing.
          }
        }
        try {
          const post = await saveCommunityPost({
            postId: communityPostId,
            type,
            body: text || mediaAssets.map((asset) => asset.file.name).join(", ") || "",
            tags,
            publish: true,
          });
          homePostId = post.id;
          setCommunityPostId(post.id);
          if (post.warning || post.status === "under_review") {
            setErr(post.warning || "This post needs review before it can appear in the Circle.");
            return;
          }
          await refreshCommunityFeed();
        } catch (syncError) {
          // The Circle post is the primary publish target. Keep its successful publish
          // successful if the optional Home mirror encounters an RPC error.
          console.warn("Circle post was published; Home copy sync failed", syncError);
        }
      }

      let contentId = circleContentId;
      if (!contentId) {
        contentId = await publishCircleContent({
          circleId: ctx.circleId,
          type,
          body: text || mediaAssets.map((asset) => asset.file.name).join(", ") || "",
          activityId: ctx.activityId,
          visibility: circle?.visibility === "public" ? "circle_plus_unmask" : "circle_only",
          journeyId: attached.journeyId,
          routineId: attached.routineId,
          productId: attached.productId,
        });
        setCircleContentId(contentId);
      }
      for (const [sortOrder, asset] of mediaAssets.entries()) {
        if (uploadedMediaIds.has(asset.id)) continue;
        const kind = asset.file.type.startsWith("video/") ? "video" : "image";
        const path = await uploadCircleMedia(ctx.circleId, asset.file, kind);
        const { error: mediaError } = await supabase.from("circle_content_media").insert({
          content_id: contentId,
          storage_path: path,
          media_type: kind,
          sort_order: sortOrder,
        });
        if (mediaError) throw mediaError;
        if (homePostId) {
          const { error: homeMediaError } = await supabase.from("community_post_media").insert({
            post_id: homePostId,
            storage_path: path,
            media_type: kind,
            sort_order: sortOrder,
          });
          if (homeMediaError) console.warn("Circle post media was saved but Home media could not be linked", homeMediaError);
        }
        setUploadedMediaIds((current) => new Set(current).add(asset.id));
      }
      if (homePostId) await refreshCommunityFeed();
      setTitle("");
      setBody("");
      setTag(null);
      setAdded({});
      setTaggedUsers([]);
      setCommunityPostId(null);
      setCircleContentId(null);
      setUploadedMediaIds(new Set());
      clearMedia();
      setLink("");
      setLinkLabel("");
      setPublishNotice("Your post is published.");
      onPublished?.(contentId);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Publish failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex justify-center bg-[#4B0719]">
      <div role="dialog" aria-modal="true" aria-label="Create a Circle post" className="flex h-[100dvh] w-full max-w-[520px] flex-col overflow-hidden bg-[#4B0719] text-[#FFF5F7]">
        <header className="flex h-[74px] shrink-0 items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top)]">
          <button type="button" aria-label="Back" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full border border-[#FFF5F7]/20">
            <ChevronLeft size={25} />
          </button>
          <button
            type="button"
            onClick={() => void handlePublish()}
            disabled={busy || !canPost || circleLoading}
            aria-label="Post to Circle"
            aria-live="polite"
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-[15px] font-bold transition-colors ${canPost ? "bg-[#E9165B] text-[#FFF5F7]" : "bg-[#FFF5F7]/15 text-[#FFF5F7]/50"}`}
          >
            <Send size={18} aria-hidden="true" className={busy ? "animate-pulse" : ""} />
            {busy ? "Posting…" : "Post"}
          </button>
        </header>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[28px] bg-[#FFF5F7] text-[#270B12]">
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-5">
            <div className="flex items-center gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-[3px] border-[#E9165B] bg-[#4B0719] text-[17px] font-bold text-[#FFF5F7]">
                {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : (circle?.name || "C").charAt(0)}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] text-[#270B12]/60">Posting in</p>
                <p className="truncate text-[17px] font-bold">{circle?.name ?? "Circle"}</p>
                <p className="text-[13px] text-[#270B12]/60">{circle ? `${circle.member_count} members · ${circle.visibility === "public" ? "Public" : "Private"}` : circleLoading ? "Checking Circle details…" : "Circle-only visibility"}</p>
              </div>
            </div>

            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (optional)"
              aria-label="Post title, optional"
              className="mt-5 h-10 w-full border-b border-[#4B0719]/10 bg-transparent text-[15px] font-semibold outline-none placeholder:font-normal placeholder:text-[#270B12]/45"
            />
            <div className="relative flex h-[190px] min-h-[150px] shrink-0 flex-col pt-3">
              <textarea
                ref={bodyRef}
                value={body}
                onChange={(e) => setBody(e.target.value.slice(0, 2000))}
                placeholder="What's on your mind?"
                aria-label="Post text"
                rows={5}
                className="h-full min-h-0 w-full flex-1 resize-none bg-transparent text-[19px] leading-relaxed outline-none placeholder:text-[#270B12]/45"
              />
            </div>

            {mediaAssets.length ? (
              <div className="mb-3 grid shrink-0 grid-cols-2 gap-2" aria-label={`${mediaAssets.length} attached media files`}>
                {mediaAssets.slice(0, 4).map((asset, index) => {
                  const remaining = mediaAssets.length - 4;
                  const showMore = index === 3 && remaining > 0;
                  const isVideo = asset.file.type.startsWith("video/");
                  return (
                    <div key={asset.id} className={`relative aspect-square min-w-0 overflow-hidden rounded-2xl bg-[#270B12] ${mediaAssets.length === 1 ? "col-span-2 aspect-video" : ""}`}>
                      {isVideo ? <video src={asset.preview} className="h-full w-full object-cover" muted playsInline preload="metadata" aria-label={`Selected video ${index + 1}`} /> : <img src={asset.preview} alt={`Selected image ${index + 1}`} className="h-full w-full object-cover" />}
                      {showMore ? <div className="absolute inset-0 flex items-center justify-center bg-[#270B12]/65 text-2xl font-bold text-white">+{remaining}</div> : null}
                      <button type="button" aria-label={`Remove media ${index + 1}`} onClick={() => removeMedia(asset.id)} className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#4B0719]/85 text-[#FFF5F7]"><X size={16} /></button>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {linkOpen ? (
              <div className="mb-3 grid gap-2">
                <label className="flex items-center gap-2">
                  <Link2 size={18} className="shrink-0 text-[#4B0719]" />
                  <input value={link} onChange={(e) => setLink(e.target.value)} type="url" placeholder="Paste a link" aria-label="Link URL" className="h-11 min-w-0 flex-1 rounded-full border border-[#4B0719]/15 bg-transparent px-4 text-[14px] outline-none placeholder:text-[#270B12]/45" />
                </label>
                <input value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Text to show (optional)" aria-label="Link display text" className="h-11 w-full rounded-full border border-[#4B0719]/15 bg-transparent px-4 text-[14px] outline-none placeholder:text-[#270B12]/45" />
              </div>
            ) : null}

            {attached.journeyId || attached.routineId || attached.productId ? (
              <div className="mb-3 flex flex-wrap gap-2">
                {attached.journeyId ? <span className="rounded-full bg-[#4B0719]/10 px-3 py-1.5 text-[13px] font-semibold">Journey: {journeys.find((item) => item.id === attached.journeyId)?.title ?? "Attached"}</span> : null}
                {attached.routineId ? <span className="rounded-full bg-[#4B0719]/10 px-3 py-1.5 text-[13px] font-semibold">Routine: {routines.find((item) => item.id === attached.routineId)?.title ?? "Attached"}</span> : null}
                {attached.productId ? <span className="rounded-full bg-[#4B0719]/10 px-3 py-1.5 text-[13px] font-semibold">Product attached</span> : null}
              </div>
            ) : null}

            {attachOpen ? (
              <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45 p-4" onClick={() => setAttachOpen(false)}>
                <section role="dialog" aria-modal="true" aria-label="Attach a reference" onClick={(event) => event.stopPropagation()} className="max-h-[75dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-[#4B0719] p-4 text-[#FFF5F7] shadow-xl">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 className="text-[16px] font-bold">Attach to post</h2>
                    <button type="button" aria-label="Close attachments" onClick={() => setAttachOpen(false)} className="flex size-11 items-center justify-center rounded-full bg-white/10"><X size={18} /></button>
                  </div>
                  <ContextAttachmentPicker value={added} onChange={setAdded} focusKind={focusKind} onDone={() => { setAttachOpen(false); setFocusKind(undefined); }} />
                </section>
              </div>
            ) : null}

            {err ? <p role="alert" className="mb-3 text-[13px] font-semibold text-[#4B0719]">{err}</p> : null}
          </div>

          <div className="relative z-10 shrink-0 border-t border-[#4B0719]/10 bg-[#FFF5F7] px-4 pb-2 pt-3">
            <div className="rounded-[20px] bg-[#4B0719] px-3 py-3 text-[#FFF5F7]">
              <button type="button" aria-expanded={tagOpen} onClick={() => setTagOpen((value) => !value)} className="flex min-h-10 w-full items-center gap-2 text-left">
                <Tag size={20} />
                <span className="font-bold">Add Tag</span>
                {selectedTag ? <span className="rounded-full bg-[#E9165B] px-3 py-1 text-[13px] font-bold">{selectedTag.label}</span> : null}
                <span className="ml-auto inline-flex items-center gap-1 text-[13px] text-[#FFF5F7]/70">Choose a tag <ChevronRight size={16} /></span>
              </button>
              {tagOpen ? (
                <div className="mt-2 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {TAGS.map((item) => (
                    <button key={item.id} type="button" aria-pressed={tag === item.id} onClick={() => { setTag(item.id); setTagOpen(false); }} className={`min-h-10 shrink-0 rounded-full px-3 text-[13px] font-bold ${tag === item.id ? "bg-[#E9165B] text-[#FFF5F7]" : "bg-[#FFF5F7]/10 text-[#FFF5F7]"}`}>{item.label}</button>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="flex items-center justify-between gap-2 py-2 text-[#4B0719]">
              <div className="flex items-center gap-1">
                <button type="button" aria-label="Upload image" onClick={() => { setErr(null); photoRef.current?.click(); }} className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#4B0719]/5"><ImageIcon size={21} /></button>
                <button type="button" aria-label="Upload video" onClick={() => { setErr(null); videoRef.current?.click(); }} className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#4B0719]/5"><Video size={21} /></button>
                <button type="button" aria-label="Insert emoji" aria-expanded={emojiOpen} onClick={() => { setEmojiOpen((value) => !value); setMentionMenuOpen(false); setUserPickerOpen(false); }} className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#4B0719]/5"><Smile size={21} /></button>
                <button type="button" aria-label="Tag a journey, routine, product, or user" aria-expanded={mentionMenuOpen} onClick={() => { setMentionMenuOpen((value) => !value); setEmojiOpen(false); setUserPickerOpen(false); }} className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#4B0719]/5"><AtSign size={21} /></button>
                <button type="button" aria-label="Add link" aria-pressed={linkOpen} onClick={() => setLinkOpen((value) => !value)} className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#4B0719]/5"><Link2 size={20} /></button>
              </div>
              <span className="shrink-0 text-[13px] tabular-nums text-[#270B12]/55">{body.length}/2,000</span>
            </div>
            <p className="flex items-center gap-2 px-1 pb-1 text-[13px] text-[#270B12]/65"><span aria-hidden="true">ⓘ</span> Everyone can reply.</p>
          </div>
        </main>

        {mentionMenuOpen ? (
          <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-4 sm:items-center" onClick={() => setMentionMenuOpen(false)}>
            <section role="dialog" aria-modal="true" aria-label="Choose something to tag" onClick={(event) => event.stopPropagation()} className="w-full max-w-sm rounded-[20px] bg-[#FFF5F7] p-4 text-[#4B0719] shadow-xl">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-[16px] font-bold">Add to your post</h2>
                <button type="button" aria-label="Close tag options" onClick={() => setMentionMenuOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#4B0719]/5"><X size={18} /></button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([
                  ["journey", "Journey", TrendingUp],
                  ["routine", "Routine", Layers],
                  ["product", "Product", Package],
                  ["user", "Person", UserRound],
                ] as const).map(([kind, label, Icon]) => (
                  <button key={kind} type="button" onClick={() => chooseMentionTarget(kind)} className="flex min-h-[56px] items-center gap-2 rounded-xl border border-[#4B0719]/10 bg-[#FCECEF] px-3 text-left text-[14px] font-semibold transition-colors hover:bg-[#F7DDE3] active:scale-[0.98]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/80"><Icon size={16} /></span>
                    {label}
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : null}
        {userPickerOpen ? (
          <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-4 sm:items-center" onClick={() => setUserPickerOpen(false)}>
            <section role="dialog" aria-modal="true" aria-label="Search users to mention" onClick={(event) => event.stopPropagation()} className="flex max-h-[75dvh] w-full max-w-sm flex-col rounded-[20px] bg-[#FFF5F7] p-4 text-[#4B0719] shadow-xl">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-[16px] font-bold">Mention a person</h2>
                <button type="button" aria-label="Close person search" onClick={() => setUserPickerOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#4B0719]/5"><X size={18} /></button>
              </div>
              <label className="sr-only" htmlFor="circle-user-search">Search users to mention</label>
              <input autoFocus id="circle-user-search" value={userQuery} onChange={(event) => searchUsers(event.target.value)} placeholder="Search users" className="h-11 w-full rounded-full border border-[#4B0719]/15 bg-transparent px-4 text-[14px] outline-none placeholder:text-[#270B12]/45 focus-visible:ring-2 focus-visible:ring-[#E9165B]" />
              <div className="mt-2 min-h-0 overflow-y-auto">
                {userSearching ? <p className="px-3 py-2 text-[14px] text-[#270B12]/60">Searching…</p> : null}
                {!userSearching && userQuery.trim().length >= 2 && userHits.length === 0 ? <p className="px-3 py-2 text-[14px] text-[#270B12]/60">No users found.</p> : null}
                {userHits.map((hit) => (
                  <button key={hit.id} type="button" onClick={() => { setTaggedUsers((current) => current.some((user) => user.id === hit.id) ? current : [...current, hit]); setUserPickerOpen(false); }} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-[#4B0719]/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E9165B]">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#4B0719] text-[12px] font-bold text-[#FFF5F7]">{hit.name.charAt(0).toUpperCase()}</span>
                    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{hit.name}</span>
                    <span className="truncate text-[12px] text-[#270B12]/55">{hit.handle ? `@${hit.handle.replace(/^@/, "")}` : "Mention"}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : null}
        {emojiOpen ? (
          <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-4 sm:items-center" onClick={() => setEmojiOpen(false)}>
            <section role="dialog" aria-modal="true" aria-label="Choose an emoji" onClick={(event) => event.stopPropagation()} className="flex w-full max-w-sm gap-2 rounded-[20px] bg-[#FFF5F7] p-4 text-[#4B0719] shadow-xl">
              {["🙂", "✨", "❤️", "👏"].map((emoji) => <button key={emoji} type="button" aria-label={`Insert ${emoji}`} onClick={() => { insertTextAtCaret(emoji); setEmojiOpen(false); }} className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#4B0719]/5 text-xl">{emoji}</button>)}
            </section>
          </div>
        ) : null}

        <input ref={photoRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => { void onPick(event.target.files); event.target.value = ""; }} />
        <input ref={videoRef} type="file" accept="video/*" multiple className="hidden" onChange={(event) => { void onPick(event.target.files); event.target.value = ""; }} />
      </div>
    </div>
  );
}
