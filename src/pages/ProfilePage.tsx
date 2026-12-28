import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bookmark,
  Calendar,
  Check,
  ChevronRight,
  Flag,
  Grid3x3,
  Heart,
  Image as ImageIcon,
  LogOut,
  Mail,
  MapPin,
  Maximize2,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Package,
  Pause,
  Play,
  Plus,
  Repeat2,
  Route,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TrendingUp,
  User,
  X,
} from "lucide-react";
import {
  BrandMuseBadge,
  SafeImage,
  formatCompactCount,
} from "@/components/ui/Primitives";
import { VideoCommentSheet } from "@/components/sheets/VideoCommentSheet";
import { MomentMediaStage } from "@/components/moments/MomentMediaStage";
import { MomentThumb } from "@/components/moments/MomentThumb";
import { formatClock } from "@/components/moments/momentMedia";
import { loadFollowCounts } from "@/services/momentEngagementService";
import { supabase } from "@/services/authClient";
import { getPublicProfiles } from "@/services/publicProfiles";
import { FollowListsScreen, type FollowListPerson } from "@/components/profile/FollowListsScreen";
import { CATALOG_PRODUCTS, HOME_VISUALS } from "@/data/runtimeData";
import { useModerationStore } from "@/store/useModerationStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import {
  getTotalCommentsCount,
  useVideoCommentsStore,
} from "@/store/useVideoCommentsStore";
import type { CreatorProfile, PulseMoment, Routine } from "@/types/unmask";
import { ProfileUnmaskScreen } from "@/components/profile/ProfileUnmaskScreen";

type ProfileContentTab = "moments" | "reposts" | "journeys" | "routines" | "shelf";
type MomentDetailMode = "moment" | "experience";

const PROFILE_TABS: {
  id: ProfileContentTab;
  label: string;
  Icon: typeof Grid3x3;
}[] = [
  { id: "moments", label: "Moments", Icon: Grid3x3 },
  { id: "reposts", label: "Reposts", Icon: Repeat2 },
  { id: "journeys", label: "Journeys", Icon: Route },
  { id: "routines", label: "Routines", Icon: Sun },
  { id: "shelf", label: "Shelf", Icon: Package },
];

function formatSkinLine(skinType: string) {
  const value = skinType.trim();
  if (!value) return "";
  const labeled = /skin/i.test(value) ? value : `${value} skin`;
  return labeled.charAt(0).toUpperCase() + labeled.slice(1);
}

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

function ProfileEmpty({
  title,
  reason,
  actionLabel,
  onAction,
}: {
  title: string;
  reason: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="px-6 py-14 text-center">
      <div className="mx-auto mb-4 w-14 h-14 rounded-full border border-[#E8E7E5] dark:border-[#2C2023] flex items-center justify-center text-[#690719] dark:text-[#D1687A]">
        <Grid3x3 size={22} strokeWidth={1.7} />
      </div>
      <h3 className="text-[18px] font-semibold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
        {title}
      </h3>
      <p className="mt-2 mx-auto max-w-[280px] text-[14px] leading-relaxed text-[#6B6B6B] dark:text-[#A8A1A2]">
        {reason}
      </p>
      <button
        type="button"
        onClick={onAction}
        className="mt-5 min-h-[40px] px-5 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white text-[14px] font-semibold cursor-pointer hover:opacity-95 transition-opacity"
      >
        {actionLabel}
      </button>
    </div>
  );
}

function ProfileMomentGrid({
  items,
  onOpen,
}: {
  items: PulseMoment[];
  onOpen: (id: string) => void;
}) {
  return (
    <div className="-mx-4 sm:-mx-6 lg:mx-0 grid grid-cols-3 gap-[2px] lg:gap-1 lg:rounded-[4px] lg:overflow-hidden">
      {items.map((moment) => {
        const viewsLabel = formatCompactCount(moment.likes);
        return (
          <button
            key={moment.id}
            type="button"
            onClick={() => onOpen(moment.id)}
            className="relative w-full aspect-[3/4] overflow-hidden bg-[#F3F0EE] dark:bg-[#120C0E] group cursor-pointer"
          >
            <MomentThumb
              src={moment.media}
              mediaType={moment.mediaType}
              alt={moment.caption}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />
            <span className="absolute left-2 bottom-2 inline-flex items-center gap-1 text-white text-[12px] font-semibold leading-none tabular-nums drop-shadow">
              <Play size={11} className="fill-white shrink-0" />
              <span>{viewsLabel}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface CreatorProfileExperienceProps {
  mode: "self" | "creator";
  creator?: CreatorProfile;
  onBack?: () => void;
}

export function CreatorProfileExperience({
  mode,
  creator,
  onBack,
}: CreatorProfileExperienceProps) {
  const [activeTab, setActiveTab] = useState<ProfileContentTab>("moments");
  const [selectedMomentId, setSelectedMomentId] = useState<string | null>(null);
  const [momentMode, setMomentMode] = useState<MomentDetailMode>("moment");
  const [commentDrawerOpen, setCommentDrawerOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [clipTime, setClipTime] = useState({ current: 0, duration: 0 });
  const momentVideoRef = useRef<HTMLVideoElement | null>(null);
  const momentAudioRef = useRef<HTMLAudioElement | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const [momentOverlayMenuOpen, setMomentOverlayMenuOpen] = useState(false);
  const momentOverlayMenuRef = useRef<HTMLDivElement>(null);
  const [brandMuseExpanded, setBrandMuseExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [messageDraft, setMessageDraft] = useState("");
  const [messageSent, setMessageSent] = useState(false);
  const [avatarViewerOpen, setAvatarViewerOpen] = useState(false);

  useEffect(() => {
    if (!momentOverlayMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (!momentOverlayMenuRef.current?.contains(e.target as Node)) {
        setMomentOverlayMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMomentOverlayMenuOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [momentOverlayMenuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!avatarViewerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAvatarViewerOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [avatarViewerOpen]);

  const [selectedJourneyIndex, setSelectedJourneyIndex] = useState(0);
  const [shelfCategoryFilter, setShelfCategoryFilter] = useState<string>("All");
  const [followListTab, setFollowListTab] = useState<"followers" | "following" | null>(null);
  const [followListPeople, setFollowListPeople] = useState<FollowListPerson[]>([]);
  const [followListLoading, setFollowListLoading] = useState(false);
  const [followListError, setFollowListError] = useState(false);

  const profile = useUnmaskStore((s) => s.profile);
  const creators = useUnmaskStore((s) => s.creators);
  const updateProfile = useUnmaskStore((s) => s.updateProfile);
  const moments = useUnmaskStore((s) => s.moments);
  const likedMoments = useUnmaskStore((s) => s.likedMoments);
  const savedMoments = useUnmaskStore((s) => s.savedMoments);
  const repostedMoments = useUnmaskStore((s) => s.repostedMoments);
  const toggleLikeMoment = useUnmaskStore((s) => s.toggleLikeMoment);
  const toggleSaveMoment = useUnmaskStore((s) => s.toggleSaveMoment);
  const toggleRepostMoment = useUnmaskStore((s) => s.toggleRepostMoment);
  const commentsByVideo = useVideoCommentsStore((s) => s.commentsByVideo);

  const journeys = useUnmaskStore((s) => s.journeys);
  const routines = useUnmaskStore((s) => s.routines);
  const shelf = useUnmaskStore((s) => s.shelf);
  const followedCreators = useUnmaskStore((s) => s.followedCreators);
  const toggleFollowCreator = useUnmaskStore((s) => s.toggleFollowCreator);
  const toggleShelfVerification = useUnmaskStore((s) => s.toggleShelfVerification);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const setCreateRoutineModalOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const openStartJourneySheet = useUnmaskStore((s) => s.openStartJourneySheet);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const logoutUser = useUnmaskStore((s) => s.logoutUser);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const themeMode = useUnmaskStore((s) => s.themeMode);
  const setThemeMode = useUnmaskStore((s) => s.setThemeMode);
  const setAppMode = useUnmaskStore((s) => s.setAppMode);
  const openReportSheet = useModerationStore((s) => s.openReportSheet);
  const removedContentIds = useModerationStore((s) => s.removedContentIds);

  const navActiveTab = useNavigationStore((s) => s.activeTab);
  const profileStack = useNavigationStore((s) => s.profileStack);
  const setTabLocalSubScreen = useNavigationStore((s) => s.setTabLocalSubScreen);

  useEffect(() => {
    if (mode !== "self") return;
    const isPushed = selectedMomentId !== null;
    setTabLocalSubScreen("profile", isPushed, {
      depth: isPushed ? 1 : 0,
      onBack: () => {
        setSelectedMomentId(null);
        setCommentDrawerOpen(false);
      },
    });
  }, [mode, selectedMomentId, setTabLocalSubScreen]);

  useEffect(() => {
    if (selectedMomentId) void useVideoCommentsStore.getState().loadComments(selectedMomentId);
  }, [selectedMomentId]);

  const [nameDraft, setNameDraft] = useState(profile.displayName);
  const [handleDraft, setHandleDraft] = useState(profile.handle);
  const [bioDraft, setBioDraft] = useState(profile.bio);
  const [skinDraft, setSkinDraft] = useState(profile.skinType);

  const targetId = mode === "self" ? profile.id : (creator?.id ?? profile.id);
  const displayName =
    mode === "self" ? profile.displayName : (creator?.name ?? profile.displayName);
  const handle =
    mode === "self" ? profile.handle : (creator?.handle ?? profile.handle);
  const avatar =
    mode === "self" ? profile.avatarUrl : (creator?.avatar ?? profile.avatarUrl);
  const brandMuse =
    mode === "self" ? profile.brandMusePartner : creator?.brandMusePartner;

  const bioText =
    mode === "self" ? profile.bio.trim() : (creator?.headline ?? "").trim();
  const skinLine =
    mode === "self"
      ? formatSkinLine(profile.skinType)
      : (creator?.skinContext ?? "").trim();
  const locationLine =
    mode === "self" ? profile.location.trim() : (creator?.location ?? "").trim();
  const initials = profileInitials(displayName);

  const profileMoments = useMemo(() => {
    const owned = moments.filter((m) =>
      mode === "self" ? m.isYours || m.creatorId === targetId : m.creatorId === targetId,
    );
    return owned.filter((m) => !removedContentIds[m.id]);
  }, [moments, mode, targetId, removedContentIds]);

  const repostedList = useMemo(() => {
    return moments.filter((m) => repostedMoments[m.id] && !removedContentIds[m.id]);
  }, [moments, repostedMoments, removedContentIds]);

  const profileJourneys = useMemo(() => {
    const filtered = journeys.filter((j) => j.authorId === targetId);
    return filtered;
  }, [journeys, targetId]);

  const profileRoutines = useMemo(() => {
    const filtered = routines.filter((r) => r.creatorId === targetId);
    return filtered;
  }, [routines, targetId]);

  const activeRoutines = profileRoutines.filter((r) => r.status === "active");
  const pastRoutines = profileRoutines.filter((r) => r.status !== "active");

  const isFollowingCreator = creator ? !!followedCreators[creator.id] : false;
  const [followCounts, setFollowCounts] = useState({ followers: 0, following: 0 });
  useEffect(() => {
    if (!targetId) return;
    void loadFollowCounts(targetId)
      .then(setFollowCounts)
      .catch(() => setFollowCounts({ followers: 0, following: 0 }));
  }, [targetId, followedCreators]);
  const followingCount = followCounts.following;
  const followersDisplay = formatCompactCount(followCounts.followers);

  const loadFollowList = async (list: "followers" | "following") => {
    if (!targetId || !supabase) return;
    setFollowListLoading(true);
    setFollowListError(false);
    try {
      const col = list === "followers" ? "follower_id" : "followee_id";
      const match = list === "followers" ? "followee_id" : "follower_id";
      const { data, error: queryError } = await supabase
        .from("profile_follows")
        .select(col)
        .eq(match, targetId)
        .limit(50);
      if (queryError) throw queryError;
      const ids = [...new Set((data ?? []).map((row) => String((row as Record<string, unknown>)[col])))];
      const publicProfiles = await getPublicProfiles(supabase, ids);
      setFollowListPeople(ids.filter((id) => id !== targetId).map((id) => {
        const local = creators.find((person) => person.id === id);
        const publicProfile = publicProfiles.get(id);
        return {
          id,
          name: publicProfile?.displayName || local?.name || "Member",
          handle: local?.handle || "",
          avatar: publicProfile?.avatarUrl || local?.avatar || "",
          verified: Boolean(local?.brandMusePartner),
        };
      }));
    } catch {
      setFollowListError(true);
    } finally {
      setFollowListLoading(false);
    }
  };

  useEffect(() => {
    if (followListTab) void loadFollowList(followListTab);
  }, [followListTab, targetId, creators]);

  const selectedMoment: PulseMoment | undefined = useMemo(
    () =>
      moments.find(
        (m) => m.id === selectedMomentId && !removedContentIds[m.id],
      ),
    [moments, selectedMomentId, removedContentIds],
  );

  useEffect(() => {
    setIsPlaying(true);
    setClipTime({ current: 0, duration: 0 });
  }, [selectedMomentId]);

  const handleSaveProfile = () => {
    updateProfile({
      displayName: nameDraft.trim() || profile.displayName,
      handle: handleDraft.trim().replace(/^@/, "") || profile.handle,
      bio: bioDraft.trim() || profile.bio,
      skinType: skinDraft,
    });
    setEditing(false);
  };

  const computeRoutineProgressPct = (routine: Routine) => {
    if (routine.status === "past") return 100;
    if (routine.status === "planned" || routine.dayCount <= 0) return 0;
    const totalDays = routine.totalDays ?? 30;
    const completedSteps = routine.steps.filter((s) => s.completedToday).length;
    const bonus = routine.steps.length > 0 ? completedSteps / routine.steps.length : 0;
    return Math.min(100, Math.max(8, Math.round(((routine.dayCount + bonus * 2.5) / totalDays) * 100)));
  };

  const shelfCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of shelf) {
      const key = item.domain === "Body care" ? "Body" : item.domain;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const base = [
      { id: "All", label: `All (${shelf.length})` },
      { id: "Skincare", label: `Skincare (${counts.get("Skincare") ?? 0})` },
      { id: "Hair", label: `Hair (${counts.get("Hair") ?? 0})` },
      { id: "Body", label: `Body (${counts.get("Body") ?? 0})` },
    ];
    return base;
  }, [shelf]);

  const filteredShelf = useMemo(() => {
    if (shelfCategoryFilter === "All") return shelf;
    return shelf.filter((item) => {
      const normalized = item.domain === "Body care" ? "Body" : item.domain;
      return normalized === shelfCategoryFilter;
    });
  }, [shelf, shelfCategoryFilter]);

  // ============================================================================
  // SCREEN 03: MOMENT DETAIL (FULL-BLEED VERTICAL VIEW)
  // ============================================================================
  if (selectedMoment) {
    const liked = !!likedMoments[selectedMoment.id];
    const saved = !!savedMoments[selectedMoment.id];
    const reposted = !!repostedMoments[selectedMoment.id];
    const linkedProd = CATALOG_PRODUCTS.find(
      (p) => p.id === selectedMoment.productId,
    );
    const timeFormatted = `${formatClock(clipTime.current)} / ${formatClock(clipTime.duration)}`;
    const scrubProgress = clipTime.duration > 0 ? Math.min(100, (clipTime.current / clipTime.duration) * 100) : 0;
    const totalMomentComments = Math.max(
      selectedMoment.comments ?? 0,
      getTotalCommentsCount(commentsByVideo[selectedMoment.id] ?? []),
    );

    return (
      <div className="max-w-[480px] mx-auto rounded-[28px] overflow-hidden relative bg-[#0E0809] text-white min-h-[640px] sm:min-h-[680px] flex flex-col justify-between shadow-lg border border-[#261C1F]">
        {/* Full-bleed Media Backdrop */}
        <MomentMediaStage
          moment={selectedMoment}
          playing={isPlaying}
          videoRef={momentVideoRef}
          audioRef={momentAudioRef}
          onPlayback={setClipTime}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-black/85 pointer-events-none" />

        {/* Top Bar: Back, Moment/Experience Pill, Menu */}
        <div className="relative z-20 flex items-center justify-between px-4 pt-4">
          <button
            type="button"
            onClick={() => {
              setSelectedMomentId(null);
              setCommentDrawerOpen(false);
            }}
            aria-label="Back to Profile"
            className="w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm hover:bg-black/45 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={19} />
          </button>

          <div className="inline-flex p-1 rounded-full bg-black/35 backdrop-blur-md border border-white/15">
            {(
              [
                ["moment", "Moment"],
                ["experience", "Experience"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMomentMode(k)}
                className={`px-3.5 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                  momentMode === k
                    ? "bg-white text-[#120C0E]"
                    : "text-white/80 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div ref={momentOverlayMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setMomentOverlayMenuOpen((prev) => !prev)}
              aria-label="Open moment actions"
              aria-expanded={momentOverlayMenuOpen}
              className="w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm hover:bg-black/45 flex items-center justify-center cursor-pointer"
            >
              <MoreHorizontal size={19} />
            </button>

            {momentOverlayMenuOpen ? (
              <div
                role="menu"
                aria-label="Video actions"
                className="absolute right-0 top-[calc(100%+6px)] z-30 w-48 rounded-[14px] bg-[#120C0E] border border-[#261C1F] shadow-xl py-1.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMomentOverlayMenuOpen(false);
                    navigateContext({ type: "moment", id: selectedMoment.id });
                  }}
                  className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-[#F5F3F2] hover:bg-[#1B1316] flex items-center gap-2 cursor-pointer"
                >
                  <Maximize2 size={14} className="text-[#A8A1A2]" />
                  <span>Full discussion</span>
                </button>
                {mode !== "self" &&
                !selectedMoment.isYours &&
                selectedMoment.creatorId !== profile.id ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMomentOverlayMenuOpen(false);
                      openReportSheet({
                        targetId: selectedMoment.id,
                        targetType: "video",
                        creatorId: selectedMoment.creatorId,
                        creatorName: selectedMoment.name,
                        creatorHandle: creator?.handle
                          ? `@${creator.handle}`
                          : `@${selectedMoment.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}`,
                        creatorAvatar: selectedMoment.face,
                        contentPreview: selectedMoment.caption,
                        fullContent: selectedMoment.caption,
                        contextLabel: `${selectedMoment.circleName || "Unmask"} · Video`,
                        mediaUrl: selectedMoment.media,
                      });
                    }}
                    className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-[#D1687A] hover:bg-[#1B1316] flex items-center gap-2 cursor-pointer"
                  >
                    <Flag size={14} />
                    <span>Report</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {/* Center Experience Overlay Card when switched to Experience */}
        {momentMode === "experience" ? (
          <div className="relative z-20 mx-4 my-auto rounded-[22px] bg-[#120C0E]/90 backdrop-blur-md border border-white/15 p-4 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D1687A]">
              Experience Breakdown
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-[12px]">
              <div className="rounded-[12px] bg-white/10 p-2.5">
                <p className="text-white/65">Skin Context</p>
                <p className="font-semibold text-white">
                  {selectedMoment.skinType ?? "—"}
                </p>
              </div>
              <div className="rounded-[12px] bg-white/10 p-2.5">
                <p className="text-white/65">Timeline</p>
                <p className="font-semibold text-white">
                  {selectedMoment.usageDuration ?? selectedMoment.timeline ?? "—"}
                </p>
              </div>
              <div className="rounded-[12px] bg-white/10 p-2.5">
                <p className="text-white/65">Cadence</p>
                <p className="font-semibold text-white">
                  {selectedMoment.usageFrequency ?? "—"}
                </p>
              </div>
              <div className="rounded-[12px] bg-white/10 p-2.5">
                <p className="text-white/65">Routine</p>
                <p className="font-semibold text-white truncate">
                  {selectedMoment.routineTitle ?? "—"}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {/* Bottom Overlay + Right Action Rail */}
        <div className="relative z-20 px-4 pb-4 pt-6 space-y-3">
          <div className="flex items-end justify-between gap-3">
            {/* Creator Info + Caption */}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    navigateContext({ type: "creator", id: selectedMoment.creatorId })
                  }
                  aria-label={`Open ${selectedMoment.name} profile`}
                  className="w-10 h-10 rounded-full overflow-hidden border border-white/60 shrink-0 cursor-pointer"
                >
                  <SafeImage
                    src={selectedMoment.face}
                    alt={selectedMoment.name}
                    className="w-full h-full object-cover"
                  />
                </button>
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      navigateContext({ type: "creator", id: selectedMoment.creatorId })
                    }
                    className="text-[14px] font-bold leading-tight inline-flex items-center gap-1 hover:underline cursor-pointer text-left"
                  >
                    <span className="truncate">{selectedMoment.name}</span>
                    <BadgeCheck size={14} className="text-white fill-[#690719] shrink-0" />
                  </button>
                  <p className="text-[12px] text-white/75 truncate">
                    @{handle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-[11px] font-medium">
                  {selectedMoment.skinType ? `${selectedMoment.skinType} Skin` : "—"}
                </span>
                {selectedMoment.momentBeat ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-[11px] font-medium">
                    {selectedMoment.momentBeat}
                  </span>
                ) : null}
              </div>

              <p className="text-[14px] leading-snug text-white">
                {selectedMoment.caption}
              </p>
            </div>

            {/* Right Vertical Engagement Rail */}
            <div className="flex flex-col items-center gap-3.5 shrink-0 pb-1">
              <button
                type="button"
                onClick={() => toggleLikeMoment(selectedMoment.id)}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <Heart
                  size={24}
                  className={
                    liked ? "fill-[#D1687A] text-[#D1687A]" : "text-white"
                  }
                />
                <span className="text-[11px] font-semibold tabular-nums">
                  {formatCompactCount(selectedMoment.likes)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCommentDrawerOpen(true)}
                aria-label="Open comments"
                aria-expanded={commentDrawerOpen}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <MessageCircle size={23} />
                <span className="text-[11px] font-semibold tabular-nums">
                  {formatCompactCount(totalMomentComments)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleRepostMoment(selectedMoment.id)}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
                aria-label="Repost Moment"
              >
                <Send
                  size={22}
                  className={reposted ? "text-[#D1687A]" : "text-white"}
                />
                <span className="text-[11px] font-semibold tabular-nums">
                  {reposted ? "Reposted" : String(selectedMoment.reposts ?? 0)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleSaveMoment(selectedMoment.id)}
                aria-label="Save Moment"
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <Bookmark
                  size={22}
                  className={
                    saved ? "fill-[#D1687A] text-[#D1687A]" : "text-white"
                  }
                />
              </button>
            </div>
          </div>

          {/* TikTok-style Bottom Comment Sheet */}
          <VideoCommentSheet
            videoId={selectedMoment.id}
            currentUserId={profile.id}
            currentUserName={profile.displayName}
            open={commentDrawerOpen}
            onClose={() => setCommentDrawerOpen(false)}
          />

          {/* Attached Product Tag Card */}
          {linkedProd ? (
            <button
              type="button"
              onClick={() =>
                navigateContext({ type: "product", id: linkedProd.id })
              }
              className="w-full rounded-[16px] bg-white/95 dark:bg-[#120C0E]/95 text-[#22070B] dark:text-[#F5F3F2] dark:border dark:border-[#261C1F] px-3 py-2 flex items-center justify-between gap-3 cursor-pointer hover:bg-white dark:hover:bg-[#1B1316] transition-colors text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <SafeImage
                  src={linkedProd.heroImageUrl}
                  alt={linkedProd.name}
                  className="w-10 h-10 rounded-[10px] object-cover shrink-0 bg-[#FAF4F4] dark:bg-[#1B1316]"
                />
                <div className="min-w-0">
                  <p className="text-[12px] font-bold truncate">
                    {linkedProd.brand}
                  </p>
                  <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] truncate">
                    {linkedProd.name}
                  </p>
                </div>
              </div>
              <ChevronRight size={17} className="text-[#6B575A] dark:text-[#A8A1A2] shrink-0" />
            </button>
          ) : null}

          {selectedMoment.journeyId ? (
            <button
              type="button"
              onClick={() => navigateContext({ type: "journey", id: selectedMoment.journeyId as string })}
              className="w-full min-h-[46px] rounded-full bg-[#690719] hover:bg-[#7B0B20] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <span>View Journey</span>
              <ArrowRight size={16} />
            </button>
          ) : null}

          {/* Bottom Playback Scrubber */}
          <div className="flex items-center gap-2.5 text-[11px] text-white/85 pt-0.5 tabular-nums">
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              aria-label={isPlaying ? "Pause clip" : "Play clip"}
              className="cursor-pointer"
            >
              {isPlaying ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <span className="shrink-0">{timeFormatted}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={scrubProgress}
              onChange={(e) => {
                const next = Number(e.target.value);
                const media = momentVideoRef.current ?? momentAudioRef.current;
                if (media && clipTime.duration > 0) {
                  media.currentTime = (next / 100) * clipTime.duration;
                  setClipTime({ current: media.currentTime, duration: clipTime.duration });
                }
              }}
              aria-label="Scrub video timeline"
              className="flex-1 accent-white h-1 cursor-pointer"
            />
            <button
              type="button"
              onClick={() =>
                navigateContext({ type: "moment", id: selectedMoment.id })
              }
              aria-label="Expand moment view"
              className="cursor-pointer"
            >
              <Maximize2 size={13} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const setCreateSheetOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const skinChipLabel =
    mode === "creator" && skinLine
      ? skinLine
      : null;

  if (followListTab) {
    const suggestedPeople: FollowListPerson[] = creators
      .filter((person) => person.id !== profile.id && !followedCreators[person.id])
      .slice(0, 30)
      .map((person) => ({
        id: person.id,
        name: person.name,
        handle: person.handle,
        avatar: person.avatar,
        verified: Boolean(person.brandMusePartner),
      }));

    return (
      <FollowListsScreen
        initialTab={followListTab}
        handle={handle}
        counts={followCounts}
        isOwner={mode === "self"}
        viewerId={profile.id}
        people={followListPeople}
        suggestions={suggestedPeople}
        loading={followListLoading}
        error={followListError}
        onBack={() => setFollowListTab(null)}
        onFindPeople={() => {
          setFollowListTab(null);
          setRoute("discover");
        }}
        onLoadList={(list) => void loadFollowList(list)}
        onRetry={() => void loadFollowList(followListTab)}
        onOpenPerson={(id) => {
          setFollowListTab(null);
          navigateContext({ type: "creator", id });
        }}
        followed={followedCreators}
        onToggleFollow={(id) => toggleFollowCreator(id)}
        onDismissSuggestion={() => undefined}
        onReportPerson={(person) =>
          openReportSheet({
            targetId: person.id,
            targetType: "comment",
            creatorId: person.id,
            creatorName: person.name,
            creatorHandle: person.handle ? `@${person.handle}` : "",
            creatorAvatar: person.avatar,
            contentPreview: person.name,
            fullContent: person.name,
            contextLabel: "Profile",
          })
        }
      />
    );
  }

  return (
    <div
      className={`max-w-[640px] mx-auto ${
        mode === "self"
          ? "pb-[calc(58px+2.5rem+env(safe-area-inset-bottom,0px))] lg:pb-8"
          : "pb-8"
      }`}
    >
      <ProfileUnmaskScreen
        mode={mode}
        creator={creator}
        displayName={displayName}
        handle={handle}
        avatarUrl={avatar}
        bio={bioText}
        skinChipLabel={skinChipLabel}
        verified={!!brandMuse}
        isFollowing={isFollowingCreator}
        onToggleFollow={() => creator && toggleFollowCreator(creator.id)}
        onMessage={() => {
          setMessageSent(false);
          setMessageModalOpen(true);
        }}
        onEditProfile={() => {
          setNameDraft(profile.displayName);
          setHandleDraft(profile.handle);
          setBioDraft(profile.bio);
          setSkinDraft(profile.skinType);
          setEditing(true);
        }}
        onOpenSettingsMenu={() => setMenuOpen((v) => !v)}
        onOpenVisitorMenu={() => setMenuOpen((v) => !v)}
        onOpenFollowSuggestions={() => setRoute("discover")}
        onOpenAddToProfile={() => setCreateSheetOpen(true)}
        onShareExperience={() => openAskModal()}
        onOpenStat={(kind) => { if (kind === "followers" || kind === "following") setFollowListTab(kind); }}
        onOpenPost={(id) => navigateContext({ type: "post", id })}
        onOpenRoutine={(routineId) => navigateContext({ type: "routine", id: routineId })}
        onOpenJourney={(journeyId) => navigateContext({ type: "journey", id: journeyId })}
        onOpenShelfProduct={(productId) => navigateContext({ type: "product", id: productId })}
        onCreateMoment={() => openMomentComposer()}
        onCreateJourney={() => openStartJourneySheet()}
        onCreateRoutine={() => setCreateRoutineModalOpen(true)}
        onAddProduct={() => openAddShelfModal()}
      />

      {menuOpen ? (
        <div ref={profileMenuRef} className="fixed top-14 right-4 z-50 w-52 rounded-[12px] bg-white dark:bg-[#120C0E] border border-black/[0.08] shadow-lg py-1.5">
          {mode === "self" ? (
            <>
              <button type="button" onClick={() => { navigateContext({ type: "settings" }); setMenuOpen(false); }} className="w-full px-4 py-2.5 text-left text-[13px] font-medium min-h-[44px]">
                Settings
              </button>
              <button type="button" onClick={() => { void logoutUser(); setMenuOpen(false); }} className="w-full px-4 py-2.5 text-left text-[13px] font-medium min-h-[44px]">
                Log out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                openReportSheet({
                  targetId: targetId,
                  targetType: "comment",
                  creatorId: creator?.id ?? targetId,
                  creatorName: displayName,
                  creatorHandle: creator?.handle ? `@${creator.handle}` : handle,
                  creatorAvatar: avatar,
                  contentPreview: profile.bio || displayName,
                  fullContent: profile.bio || displayName,
                  contextLabel: "Profile",
                });
              }}
              className="w-full px-4 py-2.5 text-left text-[13px] font-medium min-h-[44px]"
            >
              Report
            </button>
          )}
        </div>
      ) : null}

        {editing && mode === "self" ? (
          <div className="mt-3 rounded-[16px] bg-[#F7F4F2] dark:bg-[#120C0E] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2]">
              <span>Display name</span>
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[14px] text-[#111111] dark:text-[#F5F3F2]"
              />
            </label>
            <label className="space-y-1 text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2]">
              <span>Handle</span>
              <input
                type="text"
                value={handleDraft}
                onChange={(e) => setHandleDraft(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[14px] text-[#111111] dark:text-[#F5F3F2]"
              />
            </label>
            <label className="space-y-1 text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2]">
              <span>Skin context</span>
              <select
                value={skinDraft}
                onChange={(e) => setSkinDraft(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[14px] text-[#111111] dark:text-[#F5F3F2]"
              >
                {["Combination", "Dry", "Oily", "Normal", "Sensitive"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2]">
              <span>Bio</span>
              <input
                type="text"
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[14px] text-[#111111] dark:text-[#F5F3F2]"
              />
            </label>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={handleSaveProfile}
                className="min-h-[40px] px-5 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white text-[13px] font-semibold cursor-pointer"
              >
                Save profile
              </button>
            </div>
          </div>
        ) : null}

        {messageModalOpen && mode === "creator" && !editing ? (
          <div className="mt-3 rounded-[16px] bg-[#F7F4F2] dark:bg-[#120C0E] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-semibold">
                Ask {displayName} about their routine
              </p>
              <button
                type="button"
                onClick={() => setMessageModalOpen(false)}
                className="text-[#6B6B6B] dark:text-[#A8A1A2] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            {messageSent ? (
              <p className="text-[13px] font-medium text-[#690719] dark:text-[#D1687A]">
                Note sent to {displayName}.
              </p>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={messageDraft}
                  onChange={(e) => setMessageDraft(e.target.value)}
                  placeholder="Ask about layering or skin wear..."
                  className="flex-1 min-h-[40px] px-3 rounded-full bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[13px] outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!messageDraft.trim()) return;
                    setMessageDraft("");
                    setMessageSent(true);
                  }}
                  className="min-h-[40px] px-4 rounded-full bg-[#690719] text-white text-[13px] font-semibold cursor-pointer"
                >
                  Send
                </button>
              </div>
            )}
          </div>
        ) : null}

      {avatarViewerOpen && avatar ? (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 backdrop-blur-sm p-0 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`${displayName}'s profile picture`}
          onClick={() => setAvatarViewerOpen(false)}
        >
          <button
            type="button"
            onClick={() => setAvatarViewerOpen(false)}
            aria-label="Close profile picture"
            className="absolute top-[max(16px,env(safe-area-inset-top))] right-4 sm:top-6 sm:right-6 z-10 w-11 h-11 rounded-full bg-white/12 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X size={22} />
          </button>
          <img
            src={avatar}
            alt={displayName}
            onClick={(event) => event.stopPropagation()}
            className="max-w-full max-h-[100dvh] sm:max-h-[calc(100dvh-64px)] w-auto h-auto object-contain select-none"
          />
          <p className="absolute bottom-[max(18px,env(safe-area-inset-bottom))] sm:bottom-6 left-4 right-4 text-center text-[13px] font-medium text-white/80 pointer-events-none">
            {displayName}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function ProfilePage() {
  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);
  const setAuthModalOpen = useUnmaskStore((s) => s.setAuthModalOpen);

  if (!isAuthenticated) {
  
  return (
      <div className="min-h-[calc(100vh-88px)] flex items-center justify-center px-6 py-12 bg-white dark:bg-[#0A0607]">
        <div className="w-full max-w-sm text-center">
          <div className="mx-auto mb-5 w-[72px] h-[72px] rounded-full bg-[#F6EEEE] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center ring-1 ring-[#E8D5D8] dark:ring-[#2C2023]">
            <User size={28} strokeWidth={1.7} />
          </div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
            Your profile
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#6B6B6B] dark:text-[#A8A1A2]">
            Log in to keep your Shelf, share Moments, and follow people whose skin matches yours.
          </p>

          <div className="mt-7 space-y-2.5">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true, "signup_identity")}
              className="w-full min-h-[46px] rounded-full bg-[#690719] hover:bg-[#801126] text-white font-semibold text-[15px] transition-colors"
            >
              Create account
            </button>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true, "login")}
              className="w-full min-h-[46px] rounded-full bg-[#EFECEA] dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] font-semibold text-[15px] transition-colors"
            >
              Log in
            </button>
          </div>

          <p className="mt-6 text-[12px] text-[#8A7A7D] dark:text-[#8F8587]">
            You can continue browsing Unmask without an account.
          </p>
        </div>
      </div>
    );
  }

  return <CreatorProfileExperience mode="self" />;
}
