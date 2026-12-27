import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Bookmark,
  ChevronDown,
  Grid3x3,
  HelpCircle,
  Link as LinkIcon,
  MessageCircle,
  MoreHorizontal,
  Play,
  QrCode,
  Sparkles,
  Sun,
  UserPlus,
  Bell,
} from "lucide-react";
import { AuthorAvatar, formatCompactCount } from "@/components/ui/Primitives";
import { ProfileHeroAvatar } from "@/components/profile/ProfileBracketAvatar";
import {
  fetchProfileSurface,
  type ProfileSurfacePayload,
  type ProfileSurfacePost,
} from "@/services/profileSurfaceService";
import { usedDurationChip } from "@/services/communityPostRules";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import type { CreatorProfile } from "@/types/unmask";

type ProfileTab = "posts" | "questions" | "experiences" | "routines" | "saved";

const BANNER_KEY = "unmask.profile.shareBannerDismissed";

function postHasTagFrame(post: ProfileSurfacePost) {
  return post.tags.some((t) => ["product", "routine", "journey", "circle"].includes(t.type));
}

function tileThumb(post: ProfileSurfacePost) {
  const tag = post.tags.find((t) => t.thumbnailUrl);
  return tag?.thumbnailUrl ?? null;
}

function formatViews(count: number) {
  if (count <= 0) return null;
  return `${formatCompactCount(count)} views`;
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
  onShareExperience,
  onOpenStat,
  onOpenPost,
  onOpenRoutine,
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
  onShareExperience: () => void;
  onOpenStat: (kind: "following" | "followers" | "helpful") => void;
  onOpenPost: (postId: string) => void;
  onOpenRoutine: (routineId: string) => void;
}) {
  const targetId = mode === "self" ? useUnmaskStore((s) => s.profile.id) : (creator?.id ?? "");
  const routines = useUnmaskStore((s) => s.routines);
  const savedMoments = useUnmaskStore((s) => s.savedMoments);
  const openNotifications = useNavigationStore((s) => s.openNotifications);
  const setCreateSheetOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);

  const [tab, setTab] = useState<ProfileTab>("posts");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [surface, setSurface] = useState<ProfileSurfacePayload | null>(null);
  const [bioExpanded, setBioExpanded] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(
    () => typeof localStorage !== "undefined" && localStorage.getItem(BANNER_KEY) === "1",
  );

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

  const isOwner = surface?.isOwner ?? mode === "self";
  const stats = surface?.stats ?? { following: 0, followers: 0, followersGained7d: 0, helpful: 0 };

  const visiblePosts = useMemo(() => {
    const posts = surface?.posts ?? [];
    if (tab === "questions") return posts.filter((p) => p.type === "question");
    if (tab === "experiences") return posts.filter((p) => p.type === "experience");
    return posts;
  }, [surface?.posts, tab]);

  const visibleRoutines = useMemo(() => {
    const allowed = new Set((surface?.routines ?? []).map((r) => r.id));
    return routines.filter((r) => r.creatorId === targetId && (isOwner || allowed.has(r.id)));
  }, [routines, surface?.routines, targetId, isOwner]);

  const pinnedIds = useMemo(() => {
    return new Set(
      (surface?.posts ?? [])
        .filter((p) => p.profilePinnedAt)
        .slice(0, 3)
        .map((p) => p.id),
    );
  }, [surface?.posts]);

  const bioLines = bio.trim();
  const bioShort = bioLines.length > 120 && !bioExpanded ? `${bioLines.slice(0, 120)}…` : bioLines;

  const tabs: Array<{ id: ProfileTab; label: string; Icon: typeof Grid3x3; ownerOnly?: boolean }> = [
    { id: "posts", label: "Posts", Icon: Grid3x3 },
    { id: "questions", label: "Questions", Icon: HelpCircle },
    { id: "experiences", label: "Experiences", Icon: Sparkles },
    { id: "routines", label: "Routines", Icon: Sun },
    { id: "saved", label: "Saved", Icon: Bookmark, ownerOnly: true },
  ];

  if (error === "unavailable") {
    return (
      <div className="px-4 py-16 text-center space-y-4">
        <p className="text-[15px] font-semibold">This profile isn&apos;t available</p>
        <button type="button" className="min-h-[44px] px-4 rounded-full border border-black/[0.08]" onClick={() => window.history.back()}>
          Back
        </button>
      </div>
    );
  }

  return (
    <div
      data-profile-unmask="true"
      className="pb-[calc(58px+2.5rem+env(safe-area-inset-bottom,0px))] lg:pb-8"
    >
      <header className="flex items-center justify-between min-h-[44px] mb-2">
        <button
          type="button"
          aria-label={isOwner ? "Follow suggestions" : "Follow"}
          onClick={isOwner ? onOpenFollowSuggestions : onToggleFollow}
          className="w-11 h-11 flex items-center justify-center"
        >
          <UserPlus size={22} />
        </button>
        <div className="flex items-center gap-1">
          {isOwner ? (
            <button type="button" aria-label="Notifications" onClick={() => openNotifications()} className="w-11 h-11 flex items-center justify-center">
              <Bell size={20} />
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Profile menu"
            onClick={isOwner ? onOpenSettingsMenu : onOpenVisitorMenu}
            className="w-11 h-11 flex items-center justify-center"
          >
            <MoreHorizontal size={22} />
          </button>
        </div>
      </header>

      {loading ? (
        <div className="space-y-4 px-4" aria-busy="true">
          <div className="mx-auto w-24 h-24 rounded-full bg-[#EFEAEA] dark:bg-[#1C1C1C] animate-pulse" />
          <div className="h-4 w-40 mx-auto rounded bg-[#EFEAEA] dark:bg-[#1C1C1C] animate-pulse" />
          <div className="h-10 rounded bg-[#EFEAEA] dark:bg-[#1C1C1C] animate-pulse" />
        </div>
      ) : error === "load" ? (
        <div className="px-4 py-10 text-center space-y-3">
          <p className="text-[15px]">We couldn&apos;t load this profile. Try again.</p>
          <button type="button" onClick={() => void load()} className="min-h-[44px] px-5 rounded-full bg-[#8B1E2B] text-white font-semibold">
            Retry
          </button>
        </div>
      ) : (
        <>
          <ProfileHeroAvatar
            src={avatarUrl}
            name={displayName}
            showPlusBadge={isOwner}
            onPlusClick={onOpenAddToProfile}
          />

          <div className="mt-3 text-center px-4">
            <div className="flex items-center justify-center gap-1 min-w-0">
              <h1 className="text-[20px] font-semibold truncate">{displayName}</h1>
              {verified ? <BadgeCheck size={18} className="text-[#8B1E2B] shrink-0" aria-label="Verified" /> : null}
              {isOwner ? <ChevronDown size={16} className="text-[#8E8E93] shrink-0" aria-hidden /> : null}
            </div>
            <p className="text-[13px] text-[#8E8E93] dark:text-[#A8A1A2]">@{handle}</p>
          </div>

          <div className="mt-3 flex justify-center gap-2 px-4">
            {isOwner ? (
              <>
                <button type="button" onClick={onEditProfile} className="min-h-[44px] flex-1 max-w-[200px] rounded-[12px] border border-black/[0.08] bg-white dark:bg-[#1C1C1C] text-[13px] font-semibold">
                  Edit profile
                </button>
                <button type="button" aria-label="Share profile" className="w-11 h-11 rounded-[12px] border border-black/[0.08] flex items-center justify-center">
                  <QrCode size={18} />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onToggleFollow}
                  className={`min-h-[44px] flex-1 max-w-[160px] rounded-[12px] text-[13px] font-semibold ${
                    isFollowing ? "border border-black/[0.08]" : "bg-[#8B1E2B] text-white"
                  }`}
                >
                  {isFollowing ? "Following" : "Follow"}
                </button>
                <button type="button" onClick={onMessage} aria-label="Message" className="min-h-[44px] flex-1 max-w-[120px] rounded-[12px] border border-black/[0.08] text-[13px] font-semibold">
                  Message
                </button>
                <button type="button" aria-label="Share profile" className="w-11 h-11 rounded-[12px] border border-black/[0.08] flex items-center justify-center">
                  <QrCode size={18} />
                </button>
              </>
            )}
          </div>

          <h2 className="sr-only">Profile statistics</h2>
          <div className="mt-4 flex justify-center items-stretch divide-x divide-black/[0.08] px-4">
            {(
              [
                ["following", stats.following, "Following"],
                ["followers", stats.followers, "Followers"],
                ["helpful", stats.helpful, "Helpful"],
              ] as const
            ).map(([kind, value, label]) => (
              <button
                key={kind}
                type="button"
                aria-label={`${label} ${value}`}
                onClick={() => onOpenStat(kind)}
                className="flex-1 min-h-[44px] px-3 text-center"
              >
                <p className="text-[17px] font-semibold tabular-nums">{value}</p>
                <p className="text-[12px] text-[#8E8E93] flex items-center justify-center gap-1">
                  {label}
                  {kind === "followers" && stats.followersGained7d > 0 ? (
                    <span className="text-[12px] font-semibold text-[#C4949B] dark:text-[#7D1A24]">+{stats.followersGained7d}</span>
                  ) : null}
                </p>
              </button>
            ))}
          </div>

          {bioShort ? (
            <p className="mt-3 px-4 text-center text-[15px] leading-relaxed whitespace-pre-wrap">
              {bioShort}
              {bioLines.length > 120 && !bioExpanded ? (
                <button type="button" className="text-[#7D1A24] dark:text-[#C4949B] font-semibold ml-1" onClick={() => setBioExpanded(true)}>
                  more
                </button>
              ) : null}
            </p>
          ) : null}

          {skinChipLabel ? (
            <div className="mt-2 flex justify-center px-4">
              <span className="min-h-[32px] px-3 inline-flex items-center rounded-full border border-black/[0.08] text-[13px]">
                {skinChipLabel}
              </span>
            </div>
          ) : null}

          <nav aria-label="Profile content tabs" className="mt-5 flex border-b border-black/[0.08]">
            {tabs
              .filter((t) => !t.ownerOnly || isOwner)
              .map(({ id, label, Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={label}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setTab(id)}
                    className={`flex-1 min-h-[44px] flex flex-col items-center justify-center gap-0.5 relative ${
                      active ? "text-[#7D1A24] dark:text-[#C4949B]" : "text-[#8E8E93]"
                    }`}
                  >
                    <Icon size={20} />
                    {active ? <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-[#C4949B] dark:bg-[#7D1A24] rounded-full" /> : null}
                  </button>
                );
              })}
          </nav>

          {isOwner && !bannerDismissed ? (
            <div className="mx-4 mt-3 p-3 rounded-[12px] border border-black/[0.08] bg-[#FAF7F7] dark:bg-[#1C1C1C] flex items-center gap-3">
              <Sparkles size={18} className="text-[#7D1A24] dark:text-[#C4949B] shrink-0" />
              <p className="flex-1 text-[13px]">Share an experience to help people decide</p>
              <button type="button" onClick={onShareExperience} className="text-[13px] font-semibold text-[#7D1A24] dark:text-[#C4949B] min-h-[44px] px-2">
                Share
              </button>
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() => {
                  localStorage.setItem(BANNER_KEY, "1");
                  setBannerDismissed(true);
                }}
                className="text-[#8E8E93] min-h-[44px] px-1"
              >
                ×
              </button>
            </div>
          ) : null}

          {tab === "routines" ? (
            <div className="grid grid-cols-3 gap-0.5 mt-0.5">
              {visibleRoutines.map((routine) => (
                <button
                  key={routine.id}
                  type="button"
                  onClick={() => onOpenRoutine(routine.id)}
                  className="aspect-square bg-[#1C1C1C]/10 dark:bg-[#1C1C1C] text-left p-2 min-h-[44px]"
                  aria-label={`Routine ${routine.title}`}
                >
                  <span className="text-[12px] font-semibold line-clamp-3">{routine.title}</span>
                </button>
              ))}
            </div>
          ) : tab === "saved" && isOwner ? (
            <MotionSavedGrid savedMoments={savedMoments} navigateContext={navigateContext} />
          ) : (
            <div className="grid grid-cols-3 gap-0.5 mt-0.5">
              {isOwner && (surface?.draftCount ?? 0) > 0 ? (
                <button
                  type="button"
                  onClick={() => setCreateSheetOpen(true)}
                  className="aspect-square bg-[#FAF7F7] dark:bg-[#1C1C1C] flex flex-col items-center justify-center gap-1 min-h-[44px]"
                  aria-label={`Drafts ${surface?.draftCount}`}
                >
                  <span className="text-[13px] font-semibold">Drafts</span>
                  <span className="text-[12px] text-[#8E8E93]">{surface?.draftCount}</span>
                </button>
              ) : null}
              {visiblePosts.length === 0 ? (
                <a href="#profile-empty" className="contents" />
              ) : (
                visiblePosts.map((post) => (
                  <GridTile key={post.id} post={post} pinned={pinnedIds.has(post.id)} onOpen={() => onOpenPost(post.id)} />
                ))
              )}
            </div>
          )}

          {visiblePosts.length === 0 && tab !== "routines" && tab !== "saved" ? (
            <div id="profile-empty" className="py-12 text-center px-4 space-y-3">
              <p className="text-[15px] font-semibold">No posts yet</p>
              {isOwner ? (
                <button type="button" onClick={onShareExperience} className="min-h-[44px] px-5 rounded-full bg-[#8B1E2B] text-white font-semibold">
                  Share an experience
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function GridTile({
  post,
  pinned,
  onOpen,
}: {
  post: ProfileSurfacePost;
  pinned: boolean;
  onOpen: () => void;
}) {
  const framed = postHasTagFrame(post);
  const thumb = tileThumb(post);
  const views = formatViews(post.viewCount);
  const duration = post.type === "experience" ? usedDurationChip(post.tags.find((t) => t.usageDuration)?.usageDuration) : null;
  const label = post.type === "question" ? "Question" : "Experience";
  const title = post.body.replace(/\{\{tag:\d+\}\}/g, "").slice(0, 40);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative aspect-square overflow-hidden bg-[#EFEAEA] dark:bg-[#1C1C1C] min-h-[44px] text-left"
      aria-label={`${label}, ${title}, ${views ?? "no views"}`}
    >
      {thumb ? (
        <img src={thumb} alt="" className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-[12px] text-[#8E8E93] px-2">
          {title}
        </div>
      )}
      {framed ? (
        <span className="absolute inset-1 pointer-events-none" data-tile-bracket="true">
          <span className="absolute top-0 left-0 w-2 h-2 border-t border-l border-[#C4949B]" />
          <span className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[#C4949B]" />
          <span className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[#C4949B]" />
          <span className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-[#C4949B]" />
        </span>
      ) : null}
      {pinned ? (
        <span className="absolute top-1 left-1 text-[12px] font-semibold px-1.5 py-0.5 rounded-full bg-[#C4949B]/90 text-white">
          Pinned
        </span>
      ) : null}
      <span className="absolute bottom-1 left-1 text-[12px] font-semibold px-1 py-0.5 rounded bg-black/50 text-white">
        {label}
      </span>
      {views ? (
        <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 text-[12px] text-white drop-shadow-md">
          <Play size={10} fill="currentColor" /> {views}
        </span>
      ) : null}
      {duration ? (
        <span className="absolute bottom-1 right-1 text-[12px] font-semibold px-1 py-0.5 rounded bg-[#C4949B]/90 text-white">
          {duration}
        </span>
      ) : null}
    </button>
  );
}

function MotionSavedGrid({
  savedMoments,
  navigateContext,
}: {
  savedMoments: Record<string, boolean>;
  navigateContext: ReturnType<typeof useUnmaskStore.getState>["navigateContext"];
}) {
  const moments = useUnmaskStore((s) => s.moments);
  const ids = Object.keys(savedMoments).filter((id) => savedMoments[id]);
  const saved = moments.filter((m) => ids.includes(m.id));
  if (!saved.length) {
    return <p className="py-10 text-center text-[15px]">No saved posts yet</p>;
  }
  return (
    <div className="grid grid-cols-3 gap-0.5 mt-0.5">
      {saved.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => navigateContext({ type: "moment", id: m.id })}
          className="aspect-square bg-[#1C1C1C]/20"
          aria-label={`Saved moment ${m.caption}`}
        >
          <img src={m.media} alt="" className="w-full h-full object-cover" />
        </button>
      ))}
    </div>
  );
}