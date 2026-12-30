import { useEffect, useState, useRef } from "react";
import {
  AtSign,
  Video,
  Check,
  CircleHelp,
  ChevronDown,
  ChevronLeft,
  Circle,
  FileText,
  Globe,
  Image as ImageIcon,
  Send,
  Layers,
  Package,
  Save,
  Smile,
  Sparkles,
  TrendingUp,
  UserRound,
  X,
} from "lucide-react";
import { setRoutineVisibility } from "@/services/routineLifecycleService";
import { ComposeBodyEditor } from "@/components/posts/ComposeBodyEditor";
import { TagThumb } from "@/components/posts/TagVisuals";
import { mirrorToCircleContent } from "@/services/circleContentSync";
import { compressMedia } from "@/lib/mediaCompress";
import { uploadCircleMedia } from "@/services/circleProgramService";
import { supabase } from "@/services/authClient";
import {
  fetchCommunityPost,
  fetchMyDrafts,
  resolveTagPreview,
  saveCommunityPost,
  saveCommunityPostMedia,
  searchTagTargets,
  type CommunityPostRecord,
  type ResolvedTag,
  type TagSearchHit,
} from "@/services/communityPostService";
import {
  POST_BODY_LIMIT_MESSAGE,
  POST_BODY_MAX,
  POST_BODY_MIN,
  POST_BODY_MIN_HINT,
  PRODUCT_TAG_LIMIT,
  PRODUCT_TAG_LIMIT_MESSAGE,
  SEARCH_PLACEHOLDERS,
  sharedSkinChip,
  TAG_MENU_OPTIONS,
  formatComposeCount,
  insertTagTokens,
  keepConfirmedSearchHits,
  plainTextFromBody,
  productHandle,
  removeTagToken,
  tagDisplayLabel,
  clampComposeChange,
  composeBodyForSave,
  visibleComposeLength,
  type PostType,
  type SearchTagType,
} from "@/services/communityPostRules";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { hashtagLabel } from "@/lib/tagLabel";
import {
  PUBLISH_SUCCESS_MESSAGE,
  clearPendingPublish,
  clearWorkingDraft,
  humanPublishError,
  readPendingPublish,
  readSavedDrafts,
  readWorkingDraft,
  saveLocalDraft,
  writePendingPublish,
  writeWorkingDraft,
  type ComposeSavedDraft,
} from "@/services/composePublish";

interface AskAndExperienceFlowProps {
  mode: PostType;
  open: boolean;
  onClose: () => void;
  initialProductId?: string;
  initialCircleId?: string;
  initialPostId?: string;
}

type Attached = ResolvedTag & { searchName: string };
type ComposerMediaDraft = { id: string; file: File; preview: string };

function iconFor(type: SearchTagType) {
  if (type === "product") return Package;
  if (type === "routine") return Layers;
  if (type === "circle") return Circle;
  if (type === "journey") return TrendingUp;
  return UserRound;
}

function useVisibleViewport(active: boolean) {
  const [box, setBox] = useState({ top: 0, height: 0 });
  useEffect(() => {
    if (!active) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousDocumentOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const update = () => {
      const viewport = window.visualViewport;
      setBox({
        top: viewport?.offsetTop ?? 0,
        height: viewport?.height ?? window.innerHeight,
      });
    };
    update();
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousDocumentOverflow;
    };
  }, [active]);
  return box;
}

function composerInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

function ComposerAvatar({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span
        role="img"
        aria-label={name}
        className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center bg-[#690719] text-white text-[13px] font-semibold"
      >
        {composerInitials(name)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-10 h-10 rounded-full object-cover shrink-0"
    />
  );
}

function labelForHit(type: SearchTagType, hit: TagSearchHit) {
  if (type === "product") return hit.handle || productHandle(hit.name);
  if (type === "routine") return "@myroutines";
  if (type === "journey") return "@myjourneys";
  if (type === "circle") return `@${hit.name}`;
  return hit.handle || `@${hit.name}`;
}

export function AskAndExperienceFlow({
  mode,
  open,
  onClose,
  initialProductId,
  initialCircleId,
  initialPostId,
}: AskAndExperienceFlowProps) {
  const profile = useUnmaskStore((s) => s.profile);
  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);
  const setAuthModalOpen = useUnmaskStore((s) => s.setAuthModalOpen);
  const refreshCommunityFeed = useUnmaskStore((s) => s.refreshCommunityFeed);
  const setPublishNotice = useUnmaskStore((s) => s.setPublishNotice);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const viewport = useVisibleViewport(open);

  const [composerMode, setComposerMode] = useState<PostType>(mode);
  const [body, setBody] = useState("");
  const [composerMedia, setComposerMedia] = useState<ComposerMediaDraft[]>([]);
  const [attached, setAttached] = useState<Attached[]>([]);
  const [shareSkinType, setShareSkinType] = useState(false);
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [searchType, setSearchType] = useState<SearchTagType | null>(null);
  const [query, setQuery] = useState("");
  const [publishingRoutine, setPublishingRoutine] = useState<string | null>(null);
  const [confirmPublic, setConfirmPublic] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hits, setHits] = useState<TagSearchHit[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [limitMessage, setLimitMessage] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [drafts, setDrafts] = useState<CommunityPostRecord[]>([]);
  const [localDrafts, setLocalDrafts] = useState<ComposeSavedDraft[]>([]);
  const [closePrompt, setClosePrompt] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [caret, setCaret] = useState(0);
  const [paintKey, setPaintKey] = useState("0");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLInputElement | null>(null);
  const mediaRef = useRef<ComposerMediaDraft[]>([]);
  const publishedClosed = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const selectedHitsRef = useRef<Map<string, TagSearchHit>>(new Map());

  useEffect(() => {
    const nextIds = new Set(composerMedia.map((asset) => asset.id));
    for (const previous of mediaRef.current) {
      if (!nextIds.has(previous.id)) URL.revokeObjectURL(previous.preview);
    }
    mediaRef.current = composerMedia;
  }, [composerMedia]);

  useEffect(() => () => {
    mediaRef.current.forEach((asset) => URL.revokeObjectURL(asset.preview));
  }, []);

  const pickComposerMedia = async (files: FileList | null) => {
    if (!files?.length) return;
    const incoming = Array.from(files);
    const remaining = Math.max(0, 10 - composerMedia.length);
    const ready = await Promise.all(incoming.slice(0, remaining).map(async (file) => {
      const compressed = file.type.startsWith("image/") ? await compressMedia(file).catch(() => null) : null;
      const selected = compressed?.file ?? file;
      return { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, file: selected, preview: URL.createObjectURL(selected) };
    }));
    setComposerMedia((current) => [...current, ...ready]);
    if (incoming.length > remaining) setError("You can add up to 10 photos or videos.");
  };

  const placeholder =
    composerMode === "question" ? "What's happening?" : "Document how a product behaves over time.";

  const labels = attached.map((tag) => tagDisplayLabel(tag));
  const visibleCount = visibleComposeLength(body, labels);
  const plainLength = plainTextFromBody(body).trim().length;
  const canPost = plainLength >= POST_BODY_MIN && visibleCount <= POST_BODY_MAX;

  const bumpPaint = () => setPaintKey((key) => String(Number(key) + 1));

  const workingSnapshot = () => ({
    mode: composerMode,
    body,
    attached,
    shareSkinType,
    draftId,
    updatedAt: new Date().toISOString(),
  });

  useEffect(() => {
    if (!open) return;
    setComposerMode(mode);
    setComposerMedia([]);
    const restored = readWorkingDraft();
    setTagMenuOpen(false);
    setSearchType(null);
    setQuery("");
    setHits([]);
    setSelectedIds([]);
    setLimitMessage(null);
    setWarning(null);
    setError(null);
    setDraftsOpen(false);
    setClosePrompt(false);
    setLocalDrafts(readSavedDrafts());
    if (isAuthenticated) void fetchMyDrafts().then(setDrafts).catch(() => setDrafts([]));
    else setDrafts([]);
    setCaret(0);
    if (initialPostId) {
      setBody("");
      setAttached([]);
      setShareSkinType(false);
      setDraftId(initialPostId);
      bumpPaint();
      void fetchCommunityPost(initialPostId)
        .then((post) => {
          if (!post) return;
          const tags = post.tags.map((tag) => ({ ...tag, searchName: tag.name || tag.label }));
          setBody(post.body);
          setAttached(tags);
          setShareSkinType(post.shareSkinType);
          setDraftId(post.id);
          bumpPaint();
        })
        .catch(() => setError("Could not load this post for editing."));
      return;
    }
    if (restored && restored.mode === mode && (restored.body.trim() || restored.attached.length)) {
      setBody(restored.body);
      setAttached(restored.attached);
      setShareSkinType(restored.shareSkinType);
      setDraftId(restored.draftId);
      bumpPaint();
      return;
    }
    setBody("");
    setAttached([]);
    setShareSkinType(false);
    setDraftId(null);
    bumpPaint();

    const seed = async () => {
      const seeded: Attached[] = [];
      if (initialProductId) {
        try {
          const tag = await resolveTagPreview("product", initialProductId);
          if (tag.available) seeded.push({ ...tag, searchName: tag.name || tag.label });
        } catch {
          /* product may be unavailable */
        }
      }
      if (initialCircleId) {
        try {
          const tag = await resolveTagPreview("circle", initialCircleId);
          if (tag.available) seeded.push({ ...tag, searchName: tag.name || tag.label });
        } catch {
          /* circle may be unavailable */
        }
      }
      if (seeded.length) {
        const inserted = insertTagTokens("", 0, 0, seeded.length);
        setAttached(seeded);
        setBody(inserted.body);
        setCaret(inserted.caret);
        bumpPaint();
      }
    };
    void seed();
  }, [open, mode, initialProductId, initialCircleId, initialPostId]);

  useEffect(() => {
    if (!open) {
      publishedClosed.current = false;
      return;
    }
    if (publishedClosed.current) {
      clearWorkingDraft();
      return;
    }
    writeWorkingDraft(workingSnapshot());
  }, [open, composerMode, body, attached, shareSkinType, draftId]);

  useEffect(() => {
    if (!searchType) return;
    let active = true;
    setSearchError(null);
    setHits([]);
    void searchTagTargets(searchType, query, plainTextFromBody(body))
      .then((rows) => {
        if (active) setHits(rows);
      })
      .catch(() => {
        if (active) { setHits([]); setSearchError("Could not load tags. Try searching again."); }
      });
    return () => {
      active = false;
    };
  }, [searchType, query, body]);

  useEffect(() => {
    if (!tagMenuOpen) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-tag-menu]") || target.closest("[data-tag-toggle]")) return;
      setTagMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Backspace") return;
      const editor = document.querySelector("[data-compose-editor='true']");
      if (editor instanceof HTMLElement && document.activeElement === editor) return;
      event.preventDefault();
      setBody((value) => {
        const at = Math.min(caret, value.length);
        if (at > 0 && value.slice(0, at).endsWith("@")) {
          const next = `${value.slice(0, at - 1)}${value.slice(at)}`;
          setCaret(at - 1);
          return next;
        }
        return value;
      });
      setTagMenuOpen(false);
      bumpPaint();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [tagMenuOpen, caret]);

  useEffect(() => {
    if (!tagMenuOpen) return;
    const scroller = scrollRef.current;
    const editor = scroller?.querySelector("[data-compose-editor='true']");
    if (!scroller || !(editor instanceof HTMLElement)) return;
    const view = scroller.getBoundingClientRect();
    const box = editor.getBoundingClientRect();
    if (box.height <= view.height) {
      if (box.bottom > view.bottom) scroller.scrollTop += box.bottom - view.bottom;
      if (box.top < view.top) scroller.scrollTop -= view.top - box.top;
      return;
    }
    scroller.scrollTop += box.bottom - view.bottom;
  }, [tagMenuOpen, body]);

  if (!open) return null;

  const openSearch = (type: SearchTagType) => {
    setTagMenuOpen(false);
    setSearchType(type);
    setQuery("");
    setSelectedIds(attached.filter((tag) => tag.type === type).map((tag) => tag.targetId));
    selectedHitsRef.current = new Map(
      attached
        .filter((tag) => tag.type === type)
        .map((tag) => [
          tag.targetId,
          {
            id: tag.targetId,
            name: tag.searchName || tag.name || tag.label,
            subtitle: tag.subtitle || "",
            handle: tag.handle,
            thumbnailUrl: tag.thumbnailUrl,
          },
        ]),
    );
    setLimitMessage(null);
    setBody((value) => {
      const next = value.slice(0, caret).endsWith("@")
        ? `${value.slice(0, caret - 1)}${value.slice(caret)}`
        : value;
      return next;
    });
    bumpPaint();
  };

  const makeRoutinePublic = async (id: string) => {
    setPublishingRoutine(id);
    setSearchError(null);
    try {
      await setRoutineVisibility(id, "public");
      setHits((items) => items.map((item) => item.id === id
        ? { ...item, routineVisibility: "public", subtitle: "Public routine" } : item));
      setConfirmPublic(null);
    } catch {
      setSearchError("Could not change this routine's visibility. Please try again.");
    } finally { setPublishingRoutine(null); }
  };

  const toggleHit = (hit: TagSearchHit) => {
    setSelectedIds((current) => {
      const exists = current.includes(hit.id);
      if (exists) {
        selectedHitsRef.current.delete(hit.id);
        return current.filter((id) => id !== hit.id);
      }
      if (searchType === "product" && current.length >= PRODUCT_TAG_LIMIT) {
        setLimitMessage(PRODUCT_TAG_LIMIT_MESSAGE);
        return current;
      }
      setLimitMessage(null);
      selectedHitsRef.current.set(hit.id, hit);
      return [...current, hit.id];
    });
  };

  const confirmSearch = () => {
    if (!searchType) return;
    const type = searchType;
    const chosen = keepConfirmedSearchHits(
      selectedIds,
      [...hits, ...selectedHitsRef.current.values()],
      attached.filter((tag) => tag.type === type),
    );
    if (type === "product" && chosen.length > PRODUCT_TAG_LIMIT) {
      setLimitMessage(PRODUCT_TAG_LIMIT_MESSAGE);
      return;
    }
    void (async () => {
    const nextSelected: Attached[] = [];
    for (const hit of chosen) {
      const label = labelForHit(type, hit);
      let resolved: ResolvedTag | null = null;
      try {
        resolved = await resolveTagPreview(type, hit.id);
      } catch {
        resolved = null;
      }
      nextSelected.push({
        type,
        targetId: hit.id,
        available: resolved?.available !== false,
        label: resolved?.label || label,
        name: resolved?.name || hit.name,
        handle: resolved?.handle || hit.handle,
        subtitle: resolved?.subtitle || hit.subtitle,
        thumbnailUrl: resolved?.thumbnailUrl || hit.thumbnailUrl,
        stepCount: resolved?.stepCount,
        periods: resolved?.periods,
        productThumbs: resolved?.productThumbs,
        weekCurrent: resolved?.weekCurrent,
        weekTotal: resolved?.weekTotal,
        memberCount: resolved?.memberCount,
        usageDuration: attached.find((tag) => tag.type === type && tag.targetId === hit.id)?.usageDuration ?? null,
        searchName: hit.name,
      });
    }

    let nextBody = body;
    let nextAttached = [...attached];
    for (let index = nextAttached.length - 1; index >= 0; index -= 1) {
      if (nextAttached[index].type === type) {
        nextBody = removeTagToken(nextBody, index);
        nextAttached = nextAttached.filter((_, i) => i !== index);
      }
    }
    const startIndex = nextAttached.length;
    const inserted = insertTagTokens(nextBody, Math.min(caret, nextBody.length), startIndex, nextSelected.length);
    nextAttached = [...nextAttached, ...nextSelected];
    setAttached(nextAttached);
    setBody(inserted.body);
    setCaret(inserted.caret);
    setSearchType(null);
    bumpPaint();
    requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    });
    })();
  };

  const removeAttached = (index: number) => {
    setAttached((rows) => {
      if (rows[index]?.type === "skin_type") setShareSkinType(false);
      return rows.filter((_, i) => i !== index);
    });
    setBody((value) => removeTagToken(value, index));
    bumpPaint();
  };

  const toggleSkinType = () => {
    const skin = (profile.skinType || "").trim();
    if (shareSkinType) {
      const index = attached.findIndex((tag) => tag.type === "skin_type");
      if (index >= 0) {
        setBody((value) => removeTagToken(value, index));
        setAttached((rows) => rows.filter((_, i) => i !== index));
      }
      setShareSkinType(false);
      bumpPaint();
      return;
    }
    if (!skin || skin.toLowerCase() === "unknown") return;
    const skinTag: Attached = {
      type: "skin_type",
      targetId: skin,
      available: true,
      label: "@skintype",
      name: skin,
      subtitle: sharedSkinChip(skin),
      searchName: skin,
    };
    const inserted = insertTagTokens(body, body.length, attached.length, 1);
    setAttached([...attached, skinTag]);
    setBody(inserted.body);
    setShareSkinType(true);
    setCaret(inserted.caret);
    bumpPaint();
  };

  const persist = async (publish: boolean) => {
    writeWorkingDraft(workingSnapshot());
    if (!isAuthenticated) {
      setAuthModalOpen(true, "gateway", null);
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      writePendingPublish({ ...workingSnapshot(), publish });
      setError(humanPublishError(new Error("Failed to fetch"), false));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const post = await saveCommunityPost({
        postId: draftId,
        type: composerMode,
        body: composeBodyForSave(body, attached, shareSkinType),
        tags: attached
          .filter((tag) => tag.type !== "skin_type")
          .map((tag) => ({ type: tag.type, targetId: tag.targetId, usageDuration: tag.usageDuration ?? null })),
        shareSkinType,
        publish,
      });
      setDraftId(post.id);
      clearPendingPublish();
      if (post.warning) setWarning(post.warning);
      if (publish && (post.warning || post.status === "under_review")) {
        setWarning(
          post.warning ||
            "Notice: Your post contains language that appears to make medical treatment or diagnosis claims. It has been set to Under Review and is currently visible only to you and administrators.",
        );
        await refreshCommunityFeed();
        return;
      }
      if (publish) {
        if (composerMedia.length) {
          try {
            await saveCommunityPostMedia(post.id, composerMedia.map((asset) => asset.file));
          } catch (mediaError) {
            console.warn("Post was published but its Home media could not be attached", mediaError);
          }
        }
        const circleTag = attached.find((tag) => tag.type === "circle");
        const routineTag = attached.find((tag) => tag.type === "routine");
        const journeyTag = attached.find((tag) => tag.type === "journey");
        const productTag = attached.find((tag) => tag.type === "product");
        if (circleTag) {
          const circleContentId = await mirrorToCircleContent({
            circleId: circleTag.targetId,
            type: composerMode === "experience" ? "experience" : "question",
            body: plainTextFromBody(body),
            routineId: routineTag?.targetId,
            journeyId: journeyTag?.targetId,
            productId: productTag?.targetId,
          });
          if (circleContentId && composerMedia.length && supabase) {
            for (const [sortOrder, asset] of composerMedia.entries()) {
              const mediaType = asset.file.type.startsWith("video/") ? "video" : "image";
              const storagePath = await uploadCircleMedia(circleTag.targetId, asset.file, mediaType);
              const { error: mediaError } = await supabase.from("circle_content_media").insert({
                content_id: circleContentId,
                storage_path: storagePath,
                media_type: mediaType,
                sort_order: sortOrder,
              });
              if (mediaError) throw mediaError;
            }
          }
        }
        publishedClosed.current = true;
        setBody("");
        setComposerMedia([]);
        setAttached([]);
        setDraftId(null);
        clearWorkingDraft();
        await refreshCommunityFeed();
        setPublishNotice(PUBLISH_SUCCESS_MESSAGE);
        setRoute("home");
        if (!post.warning) onClose();
      } else {
        saveLocalDraft({ ...workingSnapshot(), draftId: post.id });
        setLocalDrafts(readSavedDrafts());
      }
    } catch (err) {
      const message = humanPublishError(err, typeof navigator === "undefined" ? true : navigator.onLine);
      setError(message);
      if (message.startsWith("No connection.")) {
        writePendingPublish({ ...workingSnapshot(), publish });
      }
    } finally {
      setBusy(false);
    }
  };

  const saveDraftAndClose = () => {
    saveLocalDraft(workingSnapshot());
    setLocalDrafts(readSavedDrafts());
    clearWorkingDraft();
    setClosePrompt(false);
    onClose();
  };

  const discardAndClose = () => {
    clearWorkingDraft();
    clearPendingPublish();
    setBody("");
    setAttached([]);
    setClosePrompt(false);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const retry = () => {
      const pending = readPendingPublish();
      if (!pending || !isAuthenticated || navigator.onLine === false) return;
      setBody(pending.body);
      setAttached(pending.attached);
      setShareSkinType(pending.shareSkinType);
      setDraftId(pending.draftId);
      void saveCommunityPost({
        postId: pending.draftId,
        type: pending.mode,
        body: composeBodyForSave(pending.body, pending.attached, pending.shareSkinType),
        tags: pending.attached
          .filter((tag) => tag.type !== "skin_type")
          .map((tag) => ({ type: tag.type, targetId: tag.targetId, usageDuration: tag.usageDuration ?? null })),
        shareSkinType: pending.shareSkinType,
        publish: pending.publish,
      })
        .then(async (post) => {
          clearPendingPublish();
          if (!pending.publish) return;
          if (post.warning || post.status === "under_review") {
            setWarning(
              post.warning ||
                "Notice: Your post contains language that appears to make medical treatment or diagnosis claims. It has been set to Under Review and is currently visible only to you and administrators.",
            );
            await refreshCommunityFeed();
            return;
          }
          publishedClosed.current = true;
          setBody("");
          setAttached([]);
          setDraftId(null);
          clearWorkingDraft();
          await refreshCommunityFeed();
          setPublishNotice(PUBLISH_SUCCESS_MESSAGE);
          setRoute("home");
          if (!post.warning) onClose();
        })
        .catch((err) => {
          setError(humanPublishError(err, navigator.onLine));
        });
    };
    window.addEventListener("online", retry);
    if (navigator.onLine && readPendingPublish()) retry();
    return () => window.removeEventListener("online", retry);
  }, [open, isAuthenticated]);

  return (
    <div
      className="fixed left-0 right-0 z-[80] flex flex-col bg-[#FFF5F7] text-[#270B12]"
      style={{ top: viewport.top, height: viewport.height || "100dvh" }}
    >
      <header className="h-[68px] shrink-0 px-3 flex items-center gap-2 bg-[#4B0719] text-white">
        <button
          type="button"
          onClick={() => {
            if (searchType) {
              setSearchType(null);
              setQuery("");
              setHits([]);
              setLimitMessage(null);
              return;
            }
            if (draftsOpen) {
              setDraftsOpen(false);
              return;
            }
            if (tagMenuOpen) {
              setTagMenuOpen(false);
              return;
            }
            if (body.trim() || attached.length) setClosePrompt(true);
            else onClose();
          }}
          aria-label="Back"
          className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
        >
          <ChevronLeft size={27} />
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDraftsOpen(true);
              setLocalDrafts(readSavedDrafts());
              if (isAuthenticated) void fetchMyDrafts().then(setDrafts).catch(() => setDrafts([]));
              else setDrafts([]);
            }}
            aria-label={`Drafts (${localDrafts.length + drafts.length})`}
            className="relative w-11 h-11 rounded-full border border-white/20 flex items-center justify-center"
          >
            <FileText size={21} />
            {localDrafts.length + drafts.length > 0 ? <span className="absolute right-1 top-1 w-2 h-2 rounded-full bg-[#F15A83]" /> : null}
          </button>
          <button
            type="button"
            disabled={busy || (!body.trim() && attached.length === 0)}
            onClick={() => void persist(false)}
            aria-label="Save draft"
            className="w-11 h-11 rounded-full border border-white/20 flex items-center justify-center disabled:opacity-40"
          >
            <Save size={20} />
          </button>
          <button
            type="button"
            disabled={!canPost || busy}
            onClick={() => void persist(true)}
            className="min-h-[44px] px-4 rounded-full bg-[#E9165B] text-white text-[14px] font-bold disabled:bg-[#690719]/40 disabled:text-white disabled:opacity-40"
          >
            <span className="inline-flex items-center justify-center gap-2" aria-live="polite">
              <Send size={17} aria-hidden="true" />
              {busy ? <span className="inline-flex items-center gap-2"><Send size={15} className="animate-pulse" /> Posting…</span> : "Post"}
            </span>
          </button>
        </div>
      </header>

      {searchType ? (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-4 py-3">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={SEARCH_PLACEHOLDERS[searchType]}
              className="w-full h-11 px-4 rounded-full bg-[#F4F1F1] dark:bg-[#1B1316] outline-none text-[15px]"
            />
            {limitMessage ? <p className="mt-2 text-[12.5px] text-[#690719] font-semibold">{limitMessage}</p> : null}
          </div>
          <div className="flex-1 overflow-y-auto px-3">
            {searchError && <p role="alert" className="px-2 py-3 text-sm text-red-700">{searchError}</p>}
            {hits.length === 0 && !searchError ? (
              <p className="text-center text-[14px] text-[#6B6B6B] py-10">
                {searchType === "routine"
                  ? "No matches. Private routines stay hidden until you set them to Public."
                  : searchType === "journey"
                    ? "No matches. Only journeys set to Public can be attached."
                    : "No matches. Try a different name."}
              </p>
            ) : (
              hits.map((hit) => {
                const checked = selectedIds.includes(hit.id);
                if (searchType === "routine" && hit.routineVisibility !== "public") return (
                  <div key={hit.id} className="space-y-2 border-b border-[#E8E7E5] px-2 py-3">
                    <p className="text-sm font-semibold">{hit.name}</p>
                    <p className="text-xs text-[#6B6B6B]">{hit.subtitle}</p>
                    {confirmPublic === hit.id ? <>
                      <p className="text-xs">Making this public lets other people see your routine.</p>
                      <button type="button" disabled={publishingRoutine === hit.id} onClick={() => void makeRoutinePublic(hit.id)} className="rounded-full bg-[#690719] px-4 py-2 text-xs font-semibold text-white">Confirm public</button>
                      <button type="button" onClick={() => setConfirmPublic(null)} className="ml-3 text-xs">Cancel</button>
                    </> : <button type="button" onClick={() => setConfirmPublic(hit.id)} className="text-xs font-semibold text-[#690719]">Make public to tag</button>}
                  </div>
                );
                return (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => toggleHit(hit)}
                    className="w-full min-h-[56px] px-2 py-2 flex items-center gap-3 text-left"
                  >
                    <TagThumb
                      tag={{
                        type: searchType,
                        targetId: hit.id,
                        available: true,
                        thumbnailUrl: hit.thumbnailUrl,
                        label: hit.name,
                      }}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="block text-[14.5px] font-semibold truncate">{hit.name}</span>
                      <span className="block text-[12.5px] text-[#6B6B6B] truncate">{hit.subtitle}</span>
                    </span>
                    <span
                      className={`w-5 h-5 rounded-[4px] border flex items-center justify-center ${
                        checked ? "bg-[#690719] border-[#690719] text-white" : "border-[#C8C2C3]"
                      }`}
                    >
                      {checked ? <Check size={13} /> : null}
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <div className="p-4 border-t border-[#E8E7E5] dark:border-[#261C1F]">
            <button
              type="button"
              onClick={confirmSearch}
              className="w-full min-h-[48px] rounded-full bg-[#690719] text-white font-bold"
            >
              Done ({selectedIds.length})
            </button>
          </div>
        </div>
      ) : draftsOpen ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <button type="button" onClick={() => setDraftsOpen(false)} className="text-[13px] font-semibold text-[#690719]">
            Back to compose
          </button>
          {localDrafts.length + drafts.length === 0 ? <p className="text-[14px] text-[#6B6B6B]">No drafts yet.</p> : null}
          {localDrafts.map((draft) => (
            <button
              key={draft.id}
              type="button"
              onClick={() => {
                setDraftId(draft.draftId);
                setBody(draft.body);
                setAttached(draft.attached);
                setShareSkinType(draft.shareSkinType);
                setDraftsOpen(false);
                bumpPaint();
              }}
              className="w-full min-h-[56px] p-3 rounded-[14px] border border-[#E8E7E5] text-left"
            >
              <p className="text-[12px] font-semibold text-[#690719]">{hashtagLabel(draft.mode === "question" ? "Question" : "Experience")}</p>
              <p className="text-[14px] line-clamp-2">{plainTextFromBody(draft.body) || "Empty draft"}</p>
            </button>
          ))}
          {drafts.map((draft) => (
            <button
              key={draft.id}
              type="button"
              onClick={() => {
                setDraftId(draft.id);
                setBody(draft.body);
                setAttached(
                  draft.tags
                    .filter((tag) => tag.type !== "skin_type")
                    .map((tag) => ({ ...tag, searchName: tag.name || tag.label })),
                );
                setShareSkinType(draft.shareSkinType);
                setDraftsOpen(false);
                bumpPaint();
              }}
              className="w-full min-h-[56px] p-3 rounded-[14px] border border-[#E8E7E5] text-left"
            >
              <p className="text-[12px] font-semibold text-[#690719]">{hashtagLabel(draft.type === "question" ? "Question" : "Experience")}</p>
              <p className="text-[14px] line-clamp-2">{plainTextFromBody(draft.body) || "Empty draft"}</p>
            </button>
          ))}
        </div>
      ) : (
        <>
          <section className="shrink-0 border-b border-[#F0D4DE] bg-[#FFF8FA] px-5 pt-6 pb-4">
            <h1 className="text-[27px] font-bold tracking-tight text-[#4B0719] text-balance">What are you doing today?</h1>
            <div role="group" aria-label="Post type" className="mt-4 flex rounded-full border-2 border-[#F1C8D6] p-1">
              <button
                type="button"
                aria-pressed={composerMode === "question"}
                onClick={() => setComposerMode("question")}
                className={`flex-1 min-h-[48px] px-2 rounded-full inline-flex items-center justify-center gap-1 whitespace-nowrap text-[12px] sm:text-[14px] font-bold transition-colors ${composerMode === "question" ? "bg-[#B00643] text-white" : "text-[#4B0719]"}`}
              >
                <CircleHelp size={19} />
                Asking a Question
              </button>
              <button
                type="button"
                aria-pressed={composerMode === "experience"}
                onClick={() => setComposerMode("experience")}
                className={`flex-1 min-h-[48px] px-2 rounded-full inline-flex items-center justify-center gap-1 whitespace-nowrap text-[12px] sm:text-[14px] font-bold transition-colors ${composerMode === "experience" ? "bg-[#B00643] text-white" : "text-[#4B0719]"}`}
              >
                <Sparkles size={19} />
                Sharing an Experience
              </button>
            </div>
          </section>
          <div ref={scrollRef} data-compose-scroll="true" className="flex-1 min-h-[72px] overflow-y-auto bg-[#FFF5F7] px-5 pt-5 space-y-4">
            <div className="flex items-center gap-3">
              <ComposerAvatar src={profile.avatarUrl} name={profile.displayName || "You"} />
              <button
                type="button"
                aria-label="Audience: Everyone"
                className="inline-flex min-h-[44px] items-center gap-2 px-3.5 rounded-full border-2 border-[#F1C8D6] text-[14px] font-bold text-[#4B0719]"
              >
                <Globe size={20} strokeWidth={2} />
                Everyone
                <ChevronDown size={18} />
              </button>
            </div>
            <ComposeBodyEditor
              body={body}
              tags={attached}
              placeholder={placeholder}
              paintKey={paintKey}
              menuOpen={tagMenuOpen}
              onChange={(next, source) => {
                const clamped = clampComposeChange(body, next, labels, source);
                if (clamped.limited) {
                  setLimitMessage(POST_BODY_LIMIT_MESSAGE);
                } else {
                  setLimitMessage(null);
                }
                setBody(clamped.body);
                if (source === "paste" || clamped.body !== next) bumpPaint();
              }}
              onCaret={setCaret}
              onAtTyped={() => setTagMenuOpen(true)}
              onAtCleared={() => setTagMenuOpen(false)}
            />
            {attached.length > 0 || composerMedia.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {composerMedia.length ? (
                  <div className="mt-3 grid w-full grid-cols-2 gap-2" aria-label={`${composerMedia.length} attached media files`}>
                    {composerMedia.slice(0, 4).map((asset, index) => (
                      <div key={asset.id} className={`relative aspect-square overflow-hidden rounded-2xl bg-[#2A0A1A] ${composerMedia.length === 1 ? "col-span-2 aspect-video" : ""}`}>
                        {asset.file.type.startsWith("video/") ? <video src={asset.preview} muted playsInline preload="metadata" className="h-full w-full object-cover" /> : <img src={asset.preview} alt={`Selected image ${index + 1}`} className="h-full w-full object-cover" />}
                        {index === 3 && composerMedia.length > 4 ? <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-2xl font-bold text-white">+{composerMedia.length - 4}</span> : null}
                        <button type="button" aria-label={`Remove media ${index + 1}`} onClick={() => setComposerMedia((current) => current.filter((item) => item.id !== asset.id))} className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white"><X size={16} /></button>
                      </div>
                    ))}
                  </div>
                ) : null}
                {attached.map((tag, index) => (
                  <button
                    key={`${tag.type}-${tag.targetId}`}
                    type="button"
                    aria-label={`Remove ${tagDisplayLabel(tag)}`}
                    onClick={() => removeAttached(index)}
                    className="min-h-[44px] px-2 inline-flex items-center gap-1 rounded-full border border-[#E8E7E5]"
                  >
                    <TagThumb tag={tag} />
                    <span className="font-bold text-[#690719] dark:text-[#E78796]">{tag.name || tagDisplayLabel(tag)}</span>
                    <X size={14} />
                  </button>
                ))}
              </div>
            ) : null}
            {profile.skinType && profile.skinType.toLowerCase() !== "unknown" ? (
              <button
                type="button"
                aria-pressed={shareSkinType}
                onClick={toggleSkinType}
                className={`min-h-[44px] px-3.5 rounded-full border text-[13px] font-semibold ${
                  shareSkinType
                    ? "bg-[#690719] text-white border-[#690719]"
                    : "border-[#E8E7E5] text-[#690719]"
                }`}
              >
                {shareSkinType ? sharedSkinChip(profile.skinType) : "Show skin type under your name"}
              </button>
            ) : null}


            {limitMessage && !searchType ? (
              <p className="text-[12.5px] text-[#690719] font-semibold">{limitMessage}</p>
            ) : null}
            {warning ? <p className="text-[13px] text-amber-800 bg-amber-50 rounded-[12px] p-3">{warning}</p> : null}
            {error ? <p className="text-[13px] text-[#690719]">{error}</p> : null}
          </div>

          {tagMenuOpen ? (
            <div
              data-tag-menu="true"
              className="shrink-0 mx-4 mb-2 rounded-[16px] border border-[#E8E7E5] dark:border-[#2C2023] overflow-hidden bg-white dark:bg-[#0A0607]"
            >
              {TAG_MENU_OPTIONS.map((option) => {
                const Icon = iconFor(option.type);
                return (
                  <button
                    key={option.type}
                    type="button"
                    onClick={() => openSearch(option.type)}
                    className="w-full min-h-[44px] px-4 flex items-center gap-3 text-left hover:bg-[#F8F4F4] dark:hover:bg-[#1B1316]"
                  >
                    <Icon size={18} className="text-[#690719]" />
                    <span className="text-[14.5px] font-semibold">{option.label}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <div data-compose-toolbar="true" className="shrink-0 border-t border-[#F0D4DE] bg-[#FFF8FA] px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center text-[#690719]">
                <button type="button" aria-label="Add image" onClick={() => fileRef.current?.click()} className="w-12 h-12 rounded-[17px] bg-[#FCE3EA] flex items-center justify-center">
                  <ImageIcon size={20} />
                </button>
                <button type="button" aria-label="Add video" onClick={() => videoRef.current?.click()} className="w-12 h-12 rounded-[17px] bg-[#FCE3EA] flex items-center justify-center">
                  <Video size={20} />
                </button>
                <button type="button" aria-label="Add GIF" aria-expanded={emojiOpen} onClick={() => { setEmojiOpen((value) => !value); setTagMenuOpen(false); }} className="w-12 h-12 rounded-[17px] bg-[#FCE3EA] flex items-center justify-center">
                  <Smile size={20} />
                </button>
                <button
                  type="button"
                  aria-label="Tag"
                  data-tag-toggle="true"
                  onClick={() => setTagMenuOpen((openMenu) => !openMenu)}
                  className="w-12 h-12 rounded-[17px] bg-[#FCE3EA] flex items-center justify-center"
                >
                  <AtSign size={20} />
                </button>
              </div>
              <div className="text-right">
                <span className="block text-[14px] tabular-nums text-[#6B6B6B]">{formatComposeCount(visibleCount)} / 1,000</span>
                {plainLength < POST_BODY_MIN ? (
                  <span className="block text-[12px] text-[#6B6B6B]">{POST_BODY_MIN_HINT}</span>
                ) : null}
              </div>
            </div>
          </div>
          <p className="shrink-0 px-5 pb-4 text-[14px] text-[#6B6B6B]">Everyone can reply.</p>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => { void pickComposerMedia(event.target.files); event.target.value = ""; }} />
          <input ref={videoRef} type="file" accept="video/*" multiple className="hidden" onChange={(event) => { void pickComposerMedia(event.target.files); event.target.value = ""; }} />
        </>
      )}
      {closePrompt ? (
        <div className="fixed inset-0 z-[95] bg-black/40 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-[18px] bg-white p-4 space-y-3" role="dialog" aria-label="Save as draft?">
            <p className="text-[16px] font-semibold">Save as draft?</p>
            <button
              type="button"
              onClick={saveDraftAndClose}
              className="w-full min-h-[44px] rounded-full bg-[#690719] text-white font-bold"
            >
              Save draft
            </button>
            <button
              type="button"
              onClick={discardAndClose}
              className="w-full min-h-[44px] rounded-full border border-[#E8E7E5] font-semibold"
            >
              Discard
            </button>
          </div>
        </div>
      ) : null}
      {emojiOpen ? (
        <div className="fixed inset-0 z-[96] flex items-end justify-center bg-black/45 p-4 sm:items-center" onClick={() => setEmojiOpen(false)}>
          <section role="dialog" aria-modal="true" aria-label="Choose an icon" onClick={(event) => event.stopPropagation()} className="flex w-full max-w-sm gap-2 rounded-[20px] bg-white p-4 text-[#690719] shadow-xl">
            {["🙂", "✨", "❤️", "👏", "🌿", "🥰"].map((emoji) => <button key={emoji} type="button" aria-label={`Insert ${emoji}`} onClick={() => { const next = `${body.slice(0, caret)}${emoji}${body.slice(caret)}`; setBody(next); setCaret(caret + emoji.length); bumpPaint(); setEmojiOpen(false); }} className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FCE3EA] text-xl">{emoji}</button>)}
          </section>
        </div>
      ) : null}
    </div>
  );
}
