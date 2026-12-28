import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Bookmark,
  Eye,
  Grid3x3,
  Images,
  Lock,
  MoreHorizontal,
  Package,
  Repeat2,
  Route,
  Share2,
  Sun,
  UserPlus,
} from "lucide-react";
import { AuthorAvatar, SafeImage, formatCompactCount } from "@/components/ui/Primitives";
import { MomentThumb } from "@/components/moments/MomentThumb";
import {
  fetchProfileSurface,
  type ProfileSurfacePayload,
  type ProfileSurfacePost,
} from "@/services/profileSurfaceService";
import { usedDurationChip } from "@/services/communityPostRules";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import type { CreatorProfile, PulseMoment, Routine, ShelfItem, TrackedJourney } from "@/types/unmask";

type ProfileTab = "moments" | "reposts" | "journeys" | "routines" | "shelf";

const SHOW_PROFILE_LOCATION = false;
const SHOW_TAB_LABELS = false;

function profileInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

function formatCount(count: number) {
  return formatCompactCount(Math.max(0, Number(count) || 0));
}

function cleanPostText(body: string) {
  return body.replace(/\{\{tag:\d+\}\}/g, "").replace(/\s+/g, " ").trim();
}

function postHasTagFrame(post: ProfileSurfacePost) {
  return post.tags.some((tag) => ["product", "routine", "journey", "circle"].includes(tag.type));
}

function postThumb(post: ProfileSurfacePost) {
  return post.tags.find((tag) => tag.thumbnailUrl)?.thumbnailUrl ?? null;
}

function postHasMultipleMedia(post: ProfileSurfacePost) {
  return post.tags.some((tag) => (tag.productThumbs?.length ?? 0) > 1);
}

function PostTile({
  post,
  pinned,
  isOwner,
  index,
  onOpen,
}: {
  post: ProfileSurfacePost;
  pinned: boolean;
  isOwner: boolean;
  index: number;
  onOpen: () => void;
}) {
  const thumb = postThumb(post);
  const text = cleanPostText(post.body) || (post.type === "question" ? "Question" : "Experience");
  const duration =
    post.type === "experience"
      ? usedDurationChip(post.tags.find((tag) => tag.usageDuration)?.usageDuration)
      : null;
  const isPrivate = isOwner && post.status !== "published";
  const typeLabel = post.type === "question" ? "Question" : "Experience";
  const isTextOnly = !thumb;

  return (
    <button
      type="button"
      onClick={onOpen}
      role="gridcell"
      aria-label={typeLabel + ", " + text.slice(0, 48) + ", " + formatCount(post.viewCount) + " views"}
      className={
        "relative w-full aspect-[3/4] overflow-hidden rounded-none bg-[var(--fill)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 " +
        (isTextOnly ? "bg-[var(--rose-bg)]" : "")
      }
    >
      {thumb ? (
        <img
          src={thumb}
          alt={typeLabel + ": " + text.slice(0, 48) + ", " + formatCount(post.viewCount) + " views"}
          loading={index < 6 ? "eager" : "lazy"}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 p-[10px] flex flex-col">
          <span className="inline-flex h-5 w-fit items-center rounded-[10px] bg-[var(--surface)] px-2 text-[11px] font-semibold text-[var(--tag)]">
            {typeLabel}
          </span>
          <p className="mt-2 text-[13px] leading-[18px] text-[var(--text)] line-clamp-6">{text}</p>
        </div>
      )}

      {!isTextOnly ? (
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/45 to-transparent pointer-events-none" />
      ) : null}

      {pinned ? (
        <span className="absolute top-1.5 left-1.5 rounded-[4px] bg-[var(--brand)] px-1.5 py-0.5 text-[11px] font-semibold text-white">
          Pinned
        </span>
      ) : null}

      {isPrivate ? (
        <Lock size={14} aria-hidden="true" className="absolute top-1.5 right-1.5 text-white drop-shadow" />
      ) : postHasMultipleMedia(post) ? (
        <Images size={16} aria-hidden="true" className="absolute top-1.5 right-1.5 text-white drop-shadow" />
      ) : null}

      {duration ? (
        <span className="absolute bottom-1.5 right-1.5 rounded-[10px] bg-black/55 px-2 py-0.5 text-[12px] font-semibold text-white">
          {duration}
        </span>
      ) : null}

      <span className={"absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 text-[12px] font-semibold tabular-nums " + (isTextOnly ? "text-[var(--text-2)]" : "text-white drop-shadow")}>
        <Eye size={14} aria-hidden="true" />
        {formatCount(post.viewCount)}
      </span>

      {postHasTagFrame(post) ? (
        <span className="absolute inset-1.5 pointer-events-none" aria-hidden="true">
          <span className="absolute top-0 left-0 h-2.5 w-2.5 border-l border-t border-[var(--rose)]" />
          <span className="absolute top-0 right-0 h-2.5 w-2.5 border-r border-t border-[var(--rose)]" />
          <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-l border-b border-[var(--rose)]" />
          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-r border-b border-[var(--rose)]" />
        </span>
      ) : null}
    </button>
  );
}

function MomentTile({
  moment,
  pinned,
  onOpen,
}: {
  moment: PulseMoment;
  index: number;
  pinned: boolean;
  onOpen: () => void;
}) {
  const views = moment.viewsCount ?? 0;
  const multiple = (moment.slides?.length ?? 0) > 1;
  return (
    <button
      type="button"
      onClick={onOpen}
      role="gridcell"
      aria-label={"Moment: " + moment.caption.slice(0, 48) + ", " + formatCount(views) + " views"}
      className="relative w-full aspect-[3/4] overflow-hidden rounded-none bg-[var(--fill)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
    >
      <MomentThumb
        src={moment.media}
        mediaType={moment.mediaType}
        alt={moment.caption}
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/45 to-transparent pointer-events-none" />
      {pinned ? (
        <span className="absolute top-1.5 left-1.5 rounded-[4px] bg-[var(--brand)] px-1.5 py-0.5 text-[11px] font-semibold text-white">
          Pinned
        </span>
      ) : null}
      {multiple ? <Images size={16} aria-hidden="true" className="absolute top-1.5 right-1.5 text-white drop-shadow" /> : null}
      <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-white drop-shadow tabular-nums">
        <Eye size={14} aria-hidden="true" />
        {formatCount(views)}
      </span>
      {moment.usageDuration ? (
        <span className="absolute bottom-1.5 right-1.5 rounded-[10px] bg-black/55 px-2 py-0.5 text-[12px] font-semibold text-white">
          Used {moment.usageDuration}
        </span>
      ) : null}
    </button>
  );
}

function JourneyTile({ journey, onOpen }: { journey: TrackedJourney; onOpen: () => void }) {
  const cover = journey.heroImage || journey.image;
  const milestoneTotal = journey.milestones?.length ?? 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      role="gridcell"
      aria-label={"Journey: " + journey.title}
      className="relative w-full aspect-[3/4] overflow-hidden rounded-none bg-[var(--rose-bg)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
    >
      {cover ? (
        <img src={cover} alt={journey.title} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        <div className="absolute inset-0 p-[10px] text-[13px] leading-[18px] text-[var(--text)]">{journey.title}</div>
      )}
      <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/50 to-transparent" />
      <div className="absolute left-2 right-2 bottom-1.5 text-white">
        <p className="text-[13px] font-semibold leading-[18px] line-clamp-2">{journey.title}</p>
        {milestoneTotal > 0 ? <p className="text-[12px]">Week {milestoneTotal}</p> : null}
      </div>
    </button>
  );
}

function RoutineTile({ routine, privateRoutine, onOpen }: { routine: Routine; privateRoutine: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      role="gridcell"
      aria-label={"Routine: " + routine.title}
      className="relative w-full aspect-[3/4] overflow-hidden rounded-none bg-[var(--fill)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
    >
      {routine.coverImage ? (
        <img src={routine.coverImage} alt={routine.title} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        <div className="absolute inset-0 p-[10px] text-[13px] leading-[18px] text-[var(--text)]">{routine.title}</div>
      )}
      <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/50 to-transparent" />
      {privateRoutine ? <Lock size={14} aria-hidden="true" className="absolute top-1.5 right-1.5 text-white drop-shadow" /> : null}
      <div className="absolute left-2 right-2 bottom-1.5 text-white">
        <p className="text-[13px] font-semibold leading-[18px] line-clamp-2">{routine.title}</p>
        <p className="text-[12px]">{routine.steps.length} steps</p>
      </div>
    </button>
  );
}

function ShelfTile({ item, onOpen }: { item: ShelfItem; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      role="gridcell"
      aria-label={"Shelf product: " + item.productName}
      className="relative w-full aspect-[3/4] overflow-hidden rounded-none bg-[var(--surface)] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
    >
      <div className="absolute inset-x-0 top-0 aspect-square p-3">
        <SafeImage src={item.image} alt={item.productName} className="w-full h-full object-contain" />
      </div>
      <p className="absolute left-2 right-2 bottom-2 text-[12px] font-semibold leading-[16px] text-[var(--text)] line-clamp-2">
        {item.productName}
      </p>
    </button>
  );
}

function DraftTile({ count, onOpen }: { count: number; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      role="gridcell"
      aria-label={"Drafts: " + count}
      className="relative w-full aspect-[3/4] bg-[var(--fill)] flex flex-col items-center justify-center gap-1 text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
    >
      <Bookmark size={24} aria-hidden="true" className="text-[var(--text-2)]" />
      <span className="text-[13px] font-semibold">Drafts: {count}</span>
    </button>
  );
}

function EmptyState({
  tab,
  isOwner,
  onAction,
}: {
  tab: ProfileTab;
  isOwner: boolean;
  onAction: () => void;
}) {
  const copy: Record<ProfileTab, {
    icon: typeof Grid3x3;
    ownerTitle: string;
    ownerHelper: string;
    ownerAction?: string;
    visitorTitle: string;
    visitorHelper?: string;
  }> = {
    moments: {
      icon: Grid3x3,
      ownerTitle: "Share your first moment",
      ownerHelper: "Post a morning routine, GRWM, or product check-in. It stays on your profile.",
      ownerAction: "Create Moment",
      visitorTitle: "No moments yet",
    },
    reposts: {
      icon: Repeat2,
      ownerTitle: "No reposts yet",
      ownerHelper: "Posts you repost will show here.",
      visitorTitle: "No reposts yet",
    },
    journeys: {
      icon: Route,
      ownerTitle: "Start a journey",
      ownerHelper: "Track your progress week by week.",
      ownerAction: "Create journey",
      visitorTitle: "No journeys yet",
    },
    routines: {
      icon: Sun,
      ownerTitle: "Build your first routine",
      ownerHelper: "Add the steps and products you use.",
      ownerAction: "Create routine",
      visitorTitle: "No routines yet",
    },
    shelf: {
      icon: Package,
      ownerTitle: "Your shelf is empty",
      ownerHelper: "Add products you use or want to try.",
      ownerAction: "Add product",
      visitorTitle: "Nothing on the shelf yet",
    },
  };
  const item = copy[tab];
  const Icon = item.icon;
  const title = isOwner ? item.ownerTitle : item.visitorTitle;
  const helper = isOwner ? item.ownerHelper : item.visitorHelper;
  return (
    <div className="min-h-[calc(100svh-56px)] flex flex-col items-center justify-start pt-12 pb-[var(--nav-clearance)] text-center px-4">
      <div className="w-20 h-20 rounded-full bg-[var(--rose-bg)] text-[var(--tag)] flex items-center justify-center">
        <Icon size={36} strokeWidth={1.7} />
      </div>
      <h2 className="mt-4 text-[17px] leading-[22px] font-semibold text-[var(--text)]">{title}</h2>
      {helper ? <p className="mt-1.5 max-w-[280px] text-[14px] leading-[20px] text-[var(--text-2)]">{helper}</p> : null}
      {isOwner && item.ownerAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 h-11 rounded-[22px] bg-[var(--brand)] px-6 text-[15px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 active:opacity-80"
        >
          {item.ownerAction}
        </button>
      ) : null}
    </div>
  );
}

export function ProfileUnmaskScreen({
  mode,
  creator,
  displayName,
  handle,
  avatarUrl,
  bio,
  skinChipLabel,
  verified,
  isFollowing,
  onToggleFollow,
  onMessage,
  onEditProfile,
  onOpenSettingsMenu,
  onOpenVisitorMenu,
  onOpenFollowSuggestions,
  onOpenAddToProfile,
  onOpenStat,
  onOpenPost,
  onOpenRoutine,
  onOpenJourney,
  onOpenShelfProduct,
  onCreateMoment,
  onCreateJourney,
  onCreateRoutine,
  onAddProduct,
}: {
  mode: "self" | "creator";
  creator?: CreatorProfile;
  displayName: string;
  handle: string;
  avatarUrl?: string | null;
  bio: string;
  skinChipLabel?: string | null;
  verified?: boolean;
  isFollowing: boolean;
  onToggleFollow: () => void;
  onMessage: () => void;
  onEditProfile: () => void;
  onOpenSettingsMenu: () => void;
  onOpenVisitorMenu: () => void;
  onOpenFollowSuggestions: () => void;
  onOpenAddToProfile: () => void;
  onOpenStat: (kind: "following" | "followers" | "helpful") => void;
  onOpenPost: (postId: string) => void;
  onOpenRoutine: (routineId: string) => void;
  onOpenJourney: (journeyId: string) => void;
  onOpenShelfProduct: (productId: string) => void;
  onCreateMoment: () => void;
  onCreateJourney: () => void;
  onCreateRoutine: () => void;
  onAddProduct: () => void;
}) {
  const targetId = mode === "self" ? useUnmaskStore((s) => s.profile.id) : (creator?.id ?? "");
  const routines = useUnmaskStore((s) => s.routines);
  const moments = useUnmaskStore((s) => s.moments);
  const repostedMoments = useUnmaskStore((s) => s.repostedMoments);
  const journeys = useUnmaskStore((s) => s.journeys);
  const shelf = useUnmaskStore((s) => s.shelf);
  const setCreateSheetOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const triggerScrollToTop = useNavigationStore((s) => s.triggerScrollToTop);
  const closeTopLayer = useNavigationStore((s) => s.closeTopLayer);

  const [tab, setTab] = useState<ProfileTab>("moments");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<"load" | "unavailable" | null>(null);
  const [surface, setSurface] = useState<ProfileSurfacePayload | null>(null);
  const [bioExpanded, setBioExpanded] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const load = async () => {
    if (!targetId) return;
    setLoading(true);
    setError(null);
    try {
      const next = await fetchProfileSurface(targetId);
      if (!next) {
        setSurface(null);
        setError("unavailable");
      } else {
        setSurface(next);
      }
    } catch {
      setError("load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [targetId]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 140);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isOwner = surface?.isOwner ?? mode === "self";
  const stats = surface?.stats ?? { following: 0, followers: 0, followersGained7d: 0, helpful: 0 };

  const profileMoments = useMemo(
    () =>
      moments.filter((moment) =>
        mode === "self" ? moment.isYours || moment.creatorId === targetId : moment.creatorId === targetId,
      ),
    [moments, mode, targetId],
  );

  const repostedList = useMemo(
    () => moments.filter((moment) => repostedMoments[moment.id] && moment.creatorId === targetId),
    [moments, repostedMoments, targetId],
  );

  const profileJourneys = useMemo(
    () => journeys.filter((journey) => journey.authorId === targetId),
    [journeys, targetId],
  );

  const visibleRoutines = useMemo(() => {
    const allowed = new Set((surface?.routines ?? []).map((routine) => routine.id));
    return routines.filter((routine) => routine.creatorId === targetId && (isOwner || allowed.has(routine.id)));
  }, [routines, surface?.routines, targetId, isOwner]);

  const routineVisibility = useMemo(
    () => new Map((surface?.routines ?? []).map((routine) => [routine.id, routine.visibility])),
    [surface?.routines],
  );

  const pinnedIds = useMemo(
    () =>
      new Set(
        (surface?.posts ?? [])
          .filter((post) => post.profilePinnedAt)
          .slice(0, 3)
          .map((post) => post.id),
      ),
    [surface?.posts],
  );

  const momentIds = new Set(profileMoments.map((moment) => moment.id));
  const visibleSurfacePosts = (surface?.posts ?? []).filter((post) => !momentIds.has(post.id));

  const bioLong = bio.trim().length > 180;
  const bioText = bio.trim();

  const tabs: Array<{ id: ProfileTab; label: string; Icon: typeof Grid3x3 }> = [
    { id: "moments", label: "Moments", Icon: Grid3x3 },
    { id: "reposts", label: "Reposts", Icon: Repeat2 },
    { id: "journeys", label: "Journeys", Icon: Route },
    { id: "routines", label: "Routines", Icon: Sun },
    { id: "shelf", label: "Shelf", Icon: Package },
  ];

  const selectProfileTab = (nextTab: ProfileTab) => {
    setTab(nextTab);
    triggerScrollToTop("profile");
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  };

  const renderMomentGrid = () => {
    if (profileMoments.length === 0 && visibleSurfacePosts.length === 0) return null;
    return (
      <div role="grid" aria-label="Moments" className="grid grid-cols-3 gap-px -mx-4 sm:-mx-6 lg:-mx-10">
        {isOwner && (surface?.draftCount ?? 0) > 0 ? (
          <DraftTile count={surface?.draftCount ?? 0} onOpen={() => setCreateSheetOpen(true)} />
        ) : null}
        {profileMoments.map((moment) => (
          <MomentTile
            key={moment.id}
            moment={moment}
            pinned={false}
            onOpen={() => navigateContext({ type: "moment", id: moment.id })}
          />
        ))}
        {visibleSurfacePosts.map((post, index) => (
          <PostTile
            key={post.id}
            post={post}
            pinned={pinnedIds.has(post.id)}
            isOwner={isOwner}
            index={index + profileMoments.length}
            onOpen={() => onOpenPost(post.id)}
          />
        ))}
      </div>
    );
  };

  const renderRepostGrid = () => {
    if (!repostedList.length) return null;
    return (
      <div role="grid" aria-label="Reposts" className="grid grid-cols-3 gap-px -mx-4 sm:-mx-6 lg:-mx-10">
        {repostedList.map((moment) => (
          <MomentTile
            key={moment.id}
            moment={moment}
            pinned={false}
            onOpen={() => navigateContext({ type: "moment", id: moment.id })}
          />
        ))}
      </div>
    );
  };

  const renderJourneyGrid = () => {
    if (!profileJourneys.length) return null;
    return (
      <div role="grid" aria-label="Journeys" className="grid grid-cols-3 gap-px -mx-4 sm:-mx-6 lg:-mx-10">
        {profileJourneys.map((journey) => (
          <JourneyTile key={journey.id} journey={journey} onOpen={() => onOpenJourney(journey.id)} />
        ))}
      </div>
    );
  };

  const renderRoutineGrid = () => {
    if (!visibleRoutines.length) return null;
    return (
      <div role="grid" aria-label="Routines" className="grid grid-cols-3 gap-px -mx-4 sm:-mx-6 lg:-mx-10">
        {visibleRoutines.map((routine) => (
          <RoutineTile
            key={routine.id}
            routine={routine}
            privateRoutine={isOwner && routineVisibility.get(routine.id) === "private"}
            onOpen={() => onOpenRoutine(routine.id)}
          />
        ))}
      </div>
    );
  };

  const renderShelfGrid = () => {
    if (!isOwner || !shelf.length) return null;
    return (
      <div role="grid" aria-label="Shelf" className="grid grid-cols-3 gap-px -mx-4 sm:-mx-6 lg:-mx-10">
        {shelf.map((item) => (
          <ShelfTile key={item.id} item={item} onOpen={() => onOpenShelfProduct(item.productId)} />
        ))}
      </div>
    );
  };

  const actionForTab = () => {
    if (tab === "moments") onCreateMoment();
    if (tab === "journeys") onCreateJourney();
    if (tab === "routines") onCreateRoutine();
    if (tab === "shelf") onAddProduct();
  };

  if (error === "unavailable") {
    return (
      <div className="pb-[var(--nav-clearance)] min-h-[calc(100svh-56px)] flex flex-col items-center justify-center px-4 text-center">
        <p className="text-[17px] font-semibold text-[var(--text)]">This profile isn&apos;t available</p>
        <button
          type="button"
          onClick={() => window.history.back()}
          className="mt-4 h-11 rounded-[22px] bg-[var(--fill)] px-6 text-[15px] font-semibold text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
        >
          Back
        </button>
      </div>
    );
  }

  return (
    <div data-profile-unmask="true" className="relative -mt-2 -mx-4 sm:-mx-6 lg:-mx-10 pb-[var(--nav-clearance)]">
      <header
        className={
          "sticky top-0 z-20 h-14 px-4 flex items-center justify-between bg-transparent transition-colors duration-150 " +
          (scrolled ? "bg-[var(--bg)] border-b border-[var(--border)]" : "border-b border-transparent")
        }
      >
        <button
          type="button"
          aria-label="Back"
          onClick={() => closeTopLayer()}
          className="w-11 h-11 flex items-center justify-center text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
        >
          <span aria-hidden="true" className="text-[24px] leading-none">‹</span>
        </button>

        {scrolled ? (
          <h1 className="absolute left-1/2 -translate-x-1/2 max-w-[55%] truncate text-[16px] font-semibold text-[var(--text)]">
            {displayName}
          </h1>
        ) : null}

        <div className="flex items-center gap-1">
          {isOwner ? (
            <button
              type="button"
              aria-label="Find people"
              onClick={onOpenFollowSuggestions}
              className="w-11 h-11 flex items-center justify-center text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
            >
              <UserPlus size={24} />
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Profile menu"
            onClick={isOwner ? onOpenSettingsMenu : onOpenVisitorMenu}
            className="w-11 h-11 flex items-center justify-center text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
          >
            <MoreHorizontal size={24} />
          </button>
        </div>
      </header>

      {loading ? (
        <div aria-busy="true" className="px-4 pb-10">
          <div className="mx-auto mt-2 w-28 h-28 rounded-full bg-[var(--fill)] animate-pulse" />
          <div className="mt-3 mx-auto h-5 w-44 rounded bg-[var(--fill)] animate-pulse" />
          <div className="mt-1.5 mx-auto h-4 w-24 rounded bg-[var(--fill)] animate-pulse" />
          <div className="mt-4 grid grid-cols-4 justify-center gap-2 max-w-[320px] mx-auto">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-11 rounded bg-[var(--fill)] animate-pulse" />
            ))}
          </div>
          <div className="mt-4 h-11 rounded-[10px] bg-[var(--fill)] animate-pulse" />
          <div className="mt-4 h-12 rounded-none bg-[var(--fill)] animate-pulse" />
          <div className="mt-4 grid grid-cols-3 gap-px">
            {Array.from({ length: 9 }).map((_, index) => (
              <div key={index} className="aspect-[3/4] bg-[var(--fill)] animate-pulse" />
            ))}
          </div>
        </div>
      ) : error === "load" ? (
        <div className="pb-[var(--nav-clearance)] min-h-[calc(100svh-56px)] flex flex-col items-center justify-center px-4 text-center">
          <p className="text-[15px] text-[var(--text)]">We couldn&apos;t load this profile. Try again.</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-4 h-11 rounded-[22px] bg-[var(--brand)] px-6 text-[15px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 active:opacity-80"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          <section className="px-4 text-center">
            <div className="mt-2 flex justify-center">
              <div className="relative w-28 h-28">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-24 h-24 rounded-full border border-[var(--border)] bg-[var(--rose-bg)] overflow-hidden">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                    ) : (
                      <span className="w-full h-full flex items-center justify-center text-[32px] font-semibold text-[var(--tag)]">
                        {profileInitials(displayName)}
                      </span>
                    )}
                  </div>
                </div>
                <span className="absolute inset-0 pointer-events-none" aria-hidden="true">
                  <span className="absolute top-0 left-0 w-5 h-5 rounded-[3px] border-l-2 border-t-2 border-[var(--rose)]" />
                  <span className="absolute top-0 right-0 w-5 h-5 rounded-[3px] border-r-2 border-t-2 border-[var(--rose)]" />
                  <span className="absolute bottom-0 left-0 w-5 h-5 rounded-[3px] border-l-2 border-b-2 border-[var(--rose)]" />
                  <span className="absolute bottom-0 right-0 w-5 h-5 rounded-[3px] border-r-2 border-b-2 border-[var(--rose)]" />
                </span>
                {isOwner ? (
                  <button
                    type="button"
                    aria-label="Add to your profile"
                    onClick={onOpenAddToProfile}
                    className="absolute -right-0.5 -bottom-0.5 w-11 h-11 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
                  >
                    <span className="w-7 h-7 rounded-full bg-[var(--brand)] text-white ring-2 ring-[var(--bg)] flex items-center justify-center text-[14px] font-semibold">
                      +
                    </span>
                  </button>
                ) : null}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-center gap-1 min-w-0">
              <h2 className="max-w-[calc(100%-64px)] truncate text-[20px] font-bold text-[var(--text)]">{displayName}</h2>
              {verified ? <BadgeCheck size={16} aria-label="Verified" className="shrink-0 text-[var(--text-2)]" /> : null}
            </div>
            <p className="mt-0.5 text-[14px] text-[var(--text-2)]">@{handle}</p>

            <div className="mt-4 flex justify-center">
              {(
                [
                  ["posts", profileMoments.length + visibleSurfacePosts.length, "Posts"],
                  ["followers", stats.followers, "Followers"],
                  ["following", stats.following, "Following"],
                  ["helpful", stats.helpful, "Helpful"],
                ] as const
              ).map(([kind, value, label]) => (
                <button
                  key={kind}
                  type="button"
                  onClick={kind === "followers" || kind === "following" || kind === "helpful" ? () => onOpenStat(kind) : undefined}
                  className="w-[76px] min-h-[44px] text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
                  aria-label={label + " " + formatCount(value)}
                >
                  <p className="text-[18px] leading-[22px] font-bold tabular-nums text-[var(--text)]">{formatCount(value)}</p>
                  <p className="mt-0.5 text-[13px] leading-[18px] text-[var(--text-2)]">{label}</p>
                </button>
              ))}
            </div>

            <div className="mt-4 px-4 flex items-center gap-2">
              {isOwner ? (
                <>
                  <button
                    type="button"
                    onClick={onEditProfile}
                    className="h-11 flex-1 rounded-[10px] bg-[var(--fill)] text-[15px] font-semibold text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 active:opacity-80"
                  >
                    Edit profile
                  </button>
                  <button
                    type="button"
                    aria-label="Share profile"
                    className="h-11 flex-1 rounded-[10px] bg-[var(--fill)] text-[15px] font-semibold text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 active:opacity-80"
                  >
                    Share profile
                  </button>
                  <button
                    type="button"
                    aria-label="Saved"
                    onClick={() => selectProfileTab("shelf")}
                    className="w-11 h-11 shrink-0 rounded-[10px] bg-[var(--fill)] text-[var(--text)] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 active:opacity-80"
                  >
                    <Bookmark size={22} />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onToggleFollow}
                    className={
                      "h-11 flex-1 rounded-[10px] text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 active:opacity-80 " +
                      (isFollowing ? "bg-[var(--fill)] text-[var(--text)]" : "bg-[var(--brand)] text-white")
                    }
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </button>
                  <button
                    type="button"
                    onClick={onMessage}
                    className="h-11 flex-1 rounded-[10px] bg-[var(--fill)] text-[15px] font-semibold text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 active:opacity-80"
                  >
                    Message
                  </button>
                  <button
                    type="button"
                    aria-label="Share profile"
                    className="w-11 h-11 shrink-0 rounded-[10px] bg-[var(--fill)] text-[var(--text)] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 active:opacity-80"
                  >
                    <Share2 size={22} />
                  </button>
                </>
              )}
            </div>

            {bioText ? (
              <div className="mt-3 px-6">
                <p className={"text-[15px] leading-[22px] text-[var(--text)] text-center " + (bioExpanded ? "" : "line-clamp-4")}>
                  {bioText}
                </p>
                {bioLong && !bioExpanded ? (
                  <button
                    type="button"
                    onClick={() => setBioExpanded(true)}
                    className="mt-0.5 text-[15px] font-semibold text-[var(--text-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
                  >
                    more
                  </button>
                ) : null}
              </div>
            ) : isOwner ? (
              <button
                type="button"
                onClick={onEditProfile}
                className="mt-3 h-8 rounded-full bg-[var(--fill)] px-3.5 text-[13px] font-semibold text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
              >
                + Add bio
              </button>
            ) : null}

            {skinChipLabel ? (
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 px-4">
                <span className="h-8 rounded-[16px] bg-[var(--surface)] border border-[var(--border)] px-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text)]">
                  <Sun size={14} className="text-[var(--tag)]" aria-hidden="true" />
                  {skinChipLabel}
                </span>
              </div>
            ) : null}

            {SHOW_PROFILE_LOCATION ? <span aria-hidden="true" /> : null}
          </section>

          <nav
            role="tablist"
            aria-label="Profile content tabs"
            className="sticky top-14 z-[15] mt-4 h-12 bg-[var(--bg)] border-b border-[var(--border)] flex"
          >
            {tabs.map(({ id, label, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-label={label}
                  aria-selected={active}
                  onClick={() => selectProfileTab(id)}
                  className={"relative flex-1 min-w-0 min-h-[44px] flex items-center justify-center text-[var(--text-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-inset " + (active ? "text-[var(--tag)]" : "")}
                >
                  <Icon size={24} aria-hidden="true" />
                  {SHOW_TAB_LABELS ? <span className="absolute bottom-0.5 text-[12px] leading-[14px]">{label}</span> : null}
                  {active ? <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-7 h-0.5 rounded-[1px] bg-[var(--tag)]" /> : null}
                </button>
              );
            })}
          </nav>

          <div className="mt-4">
            {tab === "moments" ? renderMomentGrid() : null}
            {tab === "reposts" ? renderRepostGrid() : null}
            {tab === "journeys" ? renderJourneyGrid() : null}
            {tab === "routines" ? renderRoutineGrid() : null}
            {tab === "shelf" ? renderShelfGrid() : null}

            {(
              tab === "moments"
                ? profileMoments.length === 0 && visibleSurfacePosts.length === 0
                : tab === "reposts"
                  ? repostedList.length === 0
                  : tab === "journeys"
                    ? profileJourneys.length === 0
                    : tab === "routines"
                      ? visibleRoutines.length === 0
                      : !isOwner || shelf.length === 0
            ) ? (
              <EmptyState tab={tab} isOwner={isOwner} onAction={actionForTab} />
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
