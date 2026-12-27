import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Calendar,
  Check,
  ChevronRight,
  Droplets,
  Flag,
  Grid3x3,
  Heart,
  Image as ImageIcon,
  LogOut,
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
  Sparkles,
  Sun,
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
import { CATALOG_PRODUCTS, HOME_VISUALS } from "@/data/runtimeData";
import { useModerationStore } from "@/store/useModerationStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import {
  getTotalCommentsCount,
  useVideoCommentsStore,
} from "@/store/useVideoCommentsStore";
import type { CreatorProfile, PulseMoment, Routine } from "@/types/unmask";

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
      <div className="mx-auto mb-4 w-14 h-14 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center text-[#7D1A24] dark:text-[#C4949B]">
        <Grid3x3 size={22} strokeWidth={1.7} />
      </div>
      <h3 className="text-[17px] font-semibold tracking-tight text-[#141213] dark:text-[#F5F3F2]">
        {title}
      </h3>
      <p className="mt-2 mx-auto max-w-[280px] text-[14px] leading-relaxed text-[#66666B] dark:text-[#8E8E93]">
        {reason}
      </p>
      <button
        type="button"
        onClick={onAction}
        className="mt-5 min-h-[44px] px-5 rounded-full bg-[#8B1E2B] text-white text-[14px] font-semibold cursor-pointer hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] focus-visible:ring-offset-2"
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
    <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
      {items.map((moment) => {
        const viewsLabel = formatCompactCount(moment.likes);
        return (
          <button
            key={moment.id}
            type="button"
            onClick={() => onOpen(moment.id)}
            aria-label={`Open ${moment.caption || "moment"}`}
            className="relative w-full aspect-[3/4] rounded-[12px] overflow-hidden bg-[#EFEAE9] dark:bg-[#1C1C1C] border border-black/[0.06] dark:border-white/[0.06] group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <MomentThumb
              src={moment.media}
              mediaType={moment.mediaType}
              alt={moment.caption}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
            <span className="absolute left-1.5 bottom-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-sm text-white text-[12px] font-semibold leading-none tabular-nums">
              <Play size={10} className="fill-white shrink-0" />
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
  const [bioExpanded, setBioExpanded] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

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

  const profile = useUnmaskStore((s) => s.profile);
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
  const helpfulTotal = useMemo(
    () => profileMoments.reduce((sum, m) => sum + (m.likes || 0), 0),
    [profileMoments],
  );
  const helpfulDisplay = formatCompactCount(helpfulTotal);
  const isVerifiedAccount = useMemo(
    () => profileMoments.some((m) => Boolean(m.verified)),
    [profileMoments],
  );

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

  // ============================================================================
  // SCREEN 02 (MAIN PROFILE ENTRY — REPLACES SCREEN 01) + TABS 02/04/05/06
  // ============================================================================
  const featuredJourney =
    profileJourneys[
      Math.min(selectedJourneyIndex, Math.max(0, profileJourneys.length - 1))
    ];

  return (
    <div className="max-w-[640px] mx-auto pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-12 px-4 sm:px-6 space-y-4">
      {/* Top Bar: Back arrow left, ... right */}
      <header className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={() => (onBack ? onBack() : useNavigationStore.getState().selectTab("home"))}
          aria-label="Go back"
          className="w-11 h-11 -ml-1.5 rounded-full flex items-center justify-center text-[#141213] dark:text-[#F5F3F2] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
        >
          <span className="w-9 h-9 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center">
            <ArrowLeft size={18} strokeWidth={1.9} />
          </span>
        </button>

        <div ref={profileMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Profile options"
            aria-expanded={menuOpen}
            className="w-11 h-11 -mr-1.5 rounded-full flex items-center justify-center text-[#141213] dark:text-[#F5F3F2] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <span className="w-9 h-9 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center">
              <MoreHorizontal size={18} strokeWidth={1.9} />
            </span>
          </button>

          {menuOpen ? (
            <div
              role="menu"
              aria-label="Profile menu"
              className="absolute right-0 top-[calc(100%+4px)] w-52 rounded-[16px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] shadow-[0_8px_24px_rgba(0,0,0,0.08)] dark:shadow-none py-1.5 z-30"
            >
              {mode === "self" ? (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setNameDraft(profile.displayName);
                      setHandleDraft(profile.handle);
                      setBioDraft(profile.bio);
                      setSkinDraft(profile.skinType);
                      setEditing((v) => !v);
                      setMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-4 text-left text-[14px] font-medium text-[#141213] dark:text-[#F5F3F2] hover:bg-[#FAF7F7] dark:hover:bg-[#262628] cursor-pointer"
                  >
                    {editing ? "Close editor" : "Edit profile"}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      navigateContext({ type: "studio" });
                    }}
                    className="w-full min-h-[44px] px-4 text-left text-[14px] font-medium text-[#141213] dark:text-[#F5F3F2] hover:bg-[#FAF7F7] dark:hover:bg-[#262628] cursor-pointer"
                  >
                    Creator analytics
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      navigateContext({ type: "settings" });
                    }}
                    className="w-full min-h-[44px] px-4 text-left text-[14px] font-medium text-[#141213] dark:text-[#F5F3F2] hover:bg-[#FAF7F7] dark:hover:bg-[#262628] flex items-center gap-2 cursor-pointer"
                  >
                    <Settings size={15} className="text-[#66666B] dark:text-[#8E8E93]" />
                    <span>Settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setThemeMode(themeMode === "dark" ? "light" : "dark");
                      setMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-4 text-left text-[14px] font-medium text-[#141213] dark:text-[#F5F3F2] hover:bg-[#FAF7F7] dark:hover:bg-[#262628] cursor-pointer"
                  >
                    {themeMode === "dark" ? "Light mode" : "Dark mode"}
                  </button>
                  <div className="my-1 border-t border-black/[0.08] dark:border-white/[0.08]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      void logoutUser();
                    }}
                    className="w-full min-h-[44px] px-4 text-left text-[14px] font-medium text-[#8B1E2B] dark:text-[#C4949B] hover:bg-[#FAF7F7] dark:hover:bg-[#262628] flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut size={15} />
                    <span>Log out</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setMessageSent(false);
                    setMessageModalOpen(true);
                  }}
                  className="w-full min-h-[44px] px-4 text-left text-[14px] font-medium text-[#141213] dark:text-[#F5F3F2] hover:bg-[#FAF7F7] dark:hover:bg-[#262628] cursor-pointer"
                >
                  Send note
                </button>
              )}
            </div>
          ) : null}
        </div>
      </header>

      {profileNotice ? (
        <div
          role="status"
          className="rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] px-4 py-2 text-center text-[13px] font-medium text-[#141213] dark:text-[#F5F3F2] shadow-[0_4px_16px_rgba(0,0,0,0.06)] dark:shadow-none"
        >
          {profileNotice}
        </div>
      ) : null}

      {/* Centered Identity Header */}
      <section className="flex flex-col items-center text-center">
        {avatar ? (
          <button
            type="button"
            onClick={() => setAvatarViewerOpen(true)}
            aria-label={`View ${displayName}'s profile picture`}
            className="relative w-24 h-24 rounded-full p-[3px] border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] shrink-0 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <span className="relative block w-full h-full rounded-full overflow-hidden">
              <SafeImage
                src={avatar}
                alt={displayName}
                className="w-full h-full rounded-full object-cover"
              />
            </span>
          </button>
        ) : (
          <div
            aria-label={`${displayName} has no profile picture`}
            className="relative w-24 h-24 rounded-full flex items-center justify-center bg-[#F1ECEC] dark:bg-[#262628] text-[#7D1A24] dark:text-[#C4949B] text-[28px] font-semibold border border-black/[0.08] dark:border-white/[0.08]"
          >
            {initials}
          </div>
        )}

        <div className="mt-3 space-y-0.5">
          <div className="flex items-center justify-center gap-1.5">
            <h1 className="text-[20px] font-semibold tracking-[-0.015em] text-[#141213] dark:text-[#F5F3F2]">
              {displayName}
            </h1>
            {isVerifiedAccount ? (
              <BadgeCheck
                size={17}
                aria-label="Verified"
                className="text-white fill-[#8B1E2B] shrink-0"
              />
            ) : null}
          </div>
          <p className="text-[13px] text-[#66666B] dark:text-[#8E8E93]">
            @{handle}
          </p>
        </div>

        {/* Bio (centered, max 3 lines with more toggle) */}
        {bioText ? (
          <div className="mt-2.5 max-w-[340px]">
            <p
              className={`text-[15px] leading-[1.48] text-[#141213] dark:text-[#E8E5E5] whitespace-pre-wrap ${
                bioExpanded ? "" : "line-clamp-3"
              }`}
            >
              {bioText}
            </p>
            {bioText.length > 110 ? (
              <button
                type="button"
                onClick={() => setBioExpanded((v) => !v)}
                className="mt-0.5 text-[13px] font-semibold text-[#7D1A24] dark:text-[#C4949B] hover:underline cursor-pointer"
              >
                {bioExpanded ? "less" : "more"}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Opt-in skin type & location chips */}
        {skinLine || locationLine ? (
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-[12px] font-medium text-[#66666B] dark:text-[#8E8E93]">
            {skinLine ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2]">
                <Droplets size={12} className="text-[#7D1A24] dark:text-[#C4949B]" />
                <span>{skinLine}</span>
              </span>
            ) : null}
            {locationLine ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08]">
                <MapPin size={12} />
                <span>{locationLine}</span>
              </span>
            ) : null}
          </div>
        ) : null}

        {brandMuse ? (
          <div className="mt-2 flex flex-col items-center gap-0.5 min-w-0">
            <BrandMuseBadge
              brandName={brandMuse.brandName}
              roleTitle={brandMuse.roleTitle}
              compact
              onClick={() => {
                if (brandMuse.roleTitle) {
                  setBrandMuseExpanded((v) => !v);
                } else {
                  navigateContext({ type: "brand", id: brandMuse.brandId });
                }
              }}
            />
            {brandMuseExpanded && brandMuse.roleTitle ? (
              <div className="flex items-center justify-center gap-2 flex-wrap text-[12px] font-medium text-[#7D1A24] dark:text-[#C4949B] leading-snug">
                <span>
                  Brand Muse · {brandMuse.brandName} ({brandMuse.roleTitle})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    navigateContext({ type: "brand", id: brandMuse.brandId })
                  }
                  className="underline cursor-pointer"
                >
                  View {brandMuse.brandName}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Stats Row: 4 columns with thin dividers */}
        <div className="w-full mt-5 grid grid-cols-4 items-center border-y border-black/[0.08] dark:border-white/[0.08] py-3">
          <button
            type="button"
            onClick={() => setActiveTab("moments")}
            className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] rounded-md"
          >
            <p className="text-[17px] font-semibold text-[#141213] dark:text-[#F5F3F2] tabular-nums">
              {formatCompactCount(profileMoments.length)}
            </p>
            <p className="text-[12px] text-[#66666B] dark:text-[#8E8E93]">Posts</p>
          </button>
          <div className="border-l border-black/[0.08] dark:border-white/[0.08]">
            <p className="text-[17px] font-semibold text-[#141213] dark:text-[#F5F3F2] tabular-nums">
              {followersDisplay}
            </p>
            <p className="text-[12px] text-[#66666B] dark:text-[#8E8E93]">Followers</p>
          </div>
          <div className="border-l border-black/[0.08] dark:border-white/[0.08]">
            <p className="text-[17px] font-semibold text-[#141213] dark:text-[#F5F3F2] tabular-nums">
              {formatCompactCount(followingCount)}
            </p>
            <p className="text-[12px] text-[#66666B] dark:text-[#8E8E93]">Following</p>
          </div>
          <div className="border-l border-black/[0.08] dark:border-white/[0.08]">
            <p className="text-[17px] font-semibold text-[#141213] dark:text-[#F5F3F2] tabular-nums">
              {helpfulDisplay}
            </p>
            <p className="text-[12px] text-[#66666B] dark:text-[#8E8E93]">Helpful</p>
          </div>
        </div>

        {/* Single Clean Action Row */}
        <div className="w-full mt-4 flex items-center gap-2.5">
          {mode === "self" ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setNameDraft(profile.displayName);
                  setHandleDraft(profile.handle);
                  setBioDraft(profile.bio);
                  setSkinDraft(profile.skinType);
                  setEditing((v) => !v);
                }}
                className="flex-1 min-h-[44px] rounded-full bg-[#8B1E2B] text-white text-[14px] font-semibold cursor-pointer hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] focus-visible:ring-offset-2"
              >
                {editing ? "Close editor" : "Edit profile"}
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(window.location.href);
                  setProfileNotice("Profile link copied.");
                  window.setTimeout(() => setProfileNotice(null), 2400);
                }}
                className="min-h-[44px] px-6 rounded-full border border-black/[0.08] dark:border-white/[0.08] text-[14px] font-semibold text-[#141213] dark:text-[#F5F3F2] bg-white dark:bg-[#1C1C1C] cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              >
                Share
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => creator && toggleFollowCreator(creator.id)}
                className={`flex-1 min-h-[44px] rounded-full text-[14px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] focus-visible:ring-offset-2 ${
                  isFollowingCreator
                    ? "border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] text-[#141213] dark:text-[#F5F3F2]"
                    : "bg-[#8B1E2B] text-white hover:opacity-95"
                }`}
              >
                {isFollowingCreator ? "Following" : "Follow"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMessageSent(false);
                  setMessageModalOpen((v) => !v);
                }}
                className="min-h-[44px] px-6 rounded-full border border-black/[0.08] dark:border-white/[0.08] text-[14px] font-semibold text-[#141213] dark:text-[#F5F3F2] bg-white dark:bg-[#1C1C1C] cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              >
                Message
              </button>
            </>
          )}
        </div>

        {mode === "self" && profile.isCreator && (
          <button
            type="button"
            onClick={() => setAppMode("creator")}
            className="w-full mt-3 min-h-[52px] px-3 rounded-[12px] bg-[#F7F4F2] dark:bg-[#120C0E] flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F1ECE9] dark:hover:bg-[#1B1316] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#690719] text-white flex items-center justify-center shrink-0">
                <Sparkles size={16} />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
                  Creator Studio
                </p>
                <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                  Circles, audience, and questions
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0" />
          </button>
        )}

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

        {messageModalOpen && mode === "creator" ? (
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
      </section>

      <div className="sticky top-0 z-20 -mx-4 sm:-mx-6 lg:mx-0 mt-2 bg-[#FAF7F7]/95 dark:bg-[#121212]/95 backdrop-blur-md border-b border-black/[0.08] dark:border-white/[0.08]">
        <nav
          aria-label="Profile content sections"
          className="grid grid-cols-5"
        >
          {PROFILE_TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#8B1E2B] ${
                  active
                    ? "text-[#7D1A24] dark:text-[#C4949B]"
                    : "text-[#66666B] dark:text-[#8E8E93] hover:text-[#141213] dark:hover:text-[#F5F3F2]"
                }`}
              >
                <Icon size={18} strokeWidth={active ? 2.1 : 1.75} />
                <span className="text-[12px] font-medium leading-none tracking-[-0.01em]">
                  {label}
                </span>
                {active ? (
                  <span className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-[#7D1A24] dark:bg-[#C4949B]" />
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-2">
      {activeTab === "moments" ? (
        profileMoments.length === 0 ? (
          <ProfileEmpty
            title={mode === "self" ? "Share your first Moment" : "No Moments yet"}
            reason={
              mode === "self"
                ? "Post a morning routine, GRWM, or product check-in. It stays on your profile."
                : `${displayName} hasn't posted a Moment yet.`
            }
            actionLabel={mode === "self" ? "Create Moment" : "Back to feed"}
            onAction={() =>
              mode === "self" ? openMomentComposer("Morning routine") : setRoute("home")
            }
          />
        ) : (
          <ProfileMomentGrid
            items={profileMoments}
            onOpen={(id) => {
              setMomentMode("moment");
              setCommentDrawerOpen(false);
              setSelectedMomentId(id);
            }}
          />
        )
      ) : null}

      {activeTab === "reposts" ? (
        repostedList.length === 0 ? (
          <ProfileEmpty
            title="No reposts yet"
            reason="Repost community Moments you want to keep on your profile."
            actionLabel="Explore Home Feed"
            onAction={() => setRoute("home")}
          />
        ) : (
          <ProfileMomentGrid
            items={repostedList}
            onOpen={(id) => {
              setMomentMode("moment");
              setCommentDrawerOpen(false);
              setSelectedMomentId(id);
            }}
          />
        )
      ) : null}
      </div>

      {/* ====================================================================== */}
      {/* TAB 3: JOURNEYS (SCREEN 04)                                            */}
      {/* ====================================================================== */}
      {activeTab === "journeys" ? (
        featuredJourney ? (
          <div className="space-y-4 pt-4">
            {profileJourneys.length > 1 ? (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {profileJourneys.map((j, idx) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => setSelectedJourneyIndex(idx)}
                    className={`min-h-[34px] px-3.5 py-1 rounded-full text-[12px] font-semibold whitespace-nowrap cursor-pointer ${
                      idx === selectedJourneyIndex
                        ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2]"
                        : "bg-[#FAF2F2] dark:bg-[#120C0E] dark:border dark:border-[#261C1F] text-[#6B575A] dark:text-[#A8A1A2]"
                    }`}
                  >
                    {j.title}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Featured Journey Hero Banner */}
            <div className="relative rounded-[22px] overflow-hidden bg-gradient-to-r from-[#580212] via-[#71091D] to-[#4A0311] dark:from-[#160E10] dark:via-[#120C0E] dark:to-[#0C0708] dark:border dark:border-[#261C1F] text-white dark:text-[#F5F3F2] min-h-[140px] flex items-center">
              <div className="absolute inset-y-0 right-0 w-[52%] pointer-events-none">
                <SafeImage
                  src={featuredJourney.milestones[featuredJourney.milestones.length - 1]?.photo ?? HOME_VISUALS.avatarMaya}
                  alt={featuredJourney.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#5C0314] via-[#5C0314]/65 dark:from-[#120C0E] dark:via-[#120C0E]/65 to-transparent" />
              </div>

              <div className="relative z-10 p-5 max-w-[65%] space-y-1.5">
                <h2 className="font-editorial text-[24px] sm:text-[28px] font-bold leading-tight">
                  {featuredJourney.title}
                </h2>
                <p className="text-[13px] text-white/85 dark:text-[#A8A1A2]">
                  {featuredJourney.note}
                </p>
              </div>
            </div>

            {/* Journey metrics are rendered only from actual journey records. */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[16px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-3 text-center space-y-1">
                <Calendar size={16} className="mx-auto text-[#690719] dark:text-[#D1687A]" />
                <p className="text-[13px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                  {featuredJourney.usageDuration || "—"}
                </p>
              </div>
              <div className="rounded-[16px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-3 text-center space-y-1">
                <ImageIcon size={16} className="mx-auto text-[#690719] dark:text-[#D1687A]" />
                <p className="text-[13px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                  {featuredJourney.milestones.length} updates
                </p>
              </div>
            </div>

            {/* Journey Progress Strip */}
            <section className="space-y-3">
              <h3 className="font-editorial text-[19px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                Journey Progress
              </h3>
              <div className="grid grid-cols-3 gap-2.5">
                {(featuredJourney.milestones.length >= 3
                  ? featuredJourney.milestones.slice(0, 3)
                  : [
                      {
                        id: "jp1",
                        label: "Week 1",
                        photo: HOME_VISUALS.progressThumb,
                      },
                      {
                        id: "jp2",
                        label: "Week 4",
                        photo: HOME_VISUALS.avatarMaya,
                      },
                      {
                        id: "jp3",
                        label: "Week 8",
                        photo: HOME_VISUALS.challengePortrait,
                      },
                    ]
                ).map((m, idx) => (
                  <div key={m.id} className="space-y-1.5 text-center">
                    <div className="aspect-[4/3.6] rounded-[14px] overflow-hidden bg-[#FAF4F4] dark:bg-[#120C0E]">
                      <SafeImage
                        src={
                          m.photo ?? ""
                        }
                        alt={m.label}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
                      {m.label}
                    </p>
                  </div>
                ))}
              </div>

              {/* Progress Track Dots */}
              <div className="relative flex items-center justify-around px-6 py-1">
                <div className="absolute left-10 right-10 top-1/2 -translate-y-1/2 h-[2px] bg-[#E8D5D8] dark:bg-[#261C1F]" />
                <span className="relative z-10 w-3.5 h-3.5 rounded-full bg-white dark:bg-[#1B1316] border-2 border-[#C7AEB2] dark:border-[#2C2023]" />
                <span className="relative z-10 w-3.5 h-3.5 rounded-full bg-white dark:bg-[#1B1316] border-2 border-[#C7AEB2] dark:border-[#2C2023]" />
                <span className="relative z-10 w-4 h-4 rounded-full bg-[#690719] dark:bg-[#7A0B20] ring-4 ring-[#FAF2F2] dark:ring-[#120C0E]" />
              </div>
            </section>

            {/* Products in this Journey */}
            <section className="space-y-2.5">
              <h3 className="font-editorial text-[19px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                Products in this Journey
              </h3>
              <div className="grid grid-cols-4 gap-2.5">
                {CATALOG_PRODUCTS.slice(0, 3).map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() =>
                      navigateContext({ type: "product", id: prod.id })
                    }
                    className="aspect-square rounded-[14px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-1.5 overflow-hidden cursor-pointer hover:border-[#690719] dark:hover:border-[#3A2B30]"
                  >
                    <SafeImage
                      src={prod.heroImageUrl}
                      alt={prod.name}
                      className="w-full h-full object-cover rounded-[10px]"
                    />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setActiveTab("shelf")}
                  className="aspect-square rounded-[14px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] flex items-center justify-center text-[15px] font-bold text-[#690719] dark:text-[#D1687A] cursor-pointer"
                >
                  +{Math.max(1, shelf.length - 3)}
                </button>
              </div>
            </section>

            {/* Latest Update Card */}
            {featuredJourney.milestones.length > 0 ? (
              <section className="space-y-2">
                <h3 className="font-editorial text-[18px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                  Latest Update ·{" "}
                  {
                    featuredJourney.milestones[
                      featuredJourney.milestones.length - 1
                    ].label
                  }
                </h3>
                <div className="rounded-[18px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-3.5 flex items-center justify-between gap-3">
                  <p className="text-[13px] leading-snug text-[#3E2E31] dark:text-[#A8A1A2]">
                    {
                      featuredJourney.milestones[
                        featuredJourney.milestones.length - 1
                      ].note
                    }
                  </p>
                  <SafeImage
                    src={
                      featuredJourney.milestones[
                        featuredJourney.milestones.length - 1
                      ].photo ?? HOME_VISUALS.creamThumb
                    }
                    alt="Latest milestone"
                    className="w-12 h-12 rounded-[10px] object-cover shrink-0"
                  />
                </div>
              </section>
            ) : null}

            {/* View Full Journey CTA */}
            <button
              type="button"
              onClick={() =>
                navigateContext({ type: "journey", id: featuredJourney.id })
              }
              className="w-full min-h-[48px] rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:opacity-95 transition-all"
            >
              <span>View Full Journey</span>
              <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <ProfileEmpty
            title="No Journeys yet"
            reason="Document how a product behaves over weeks so your answers carry lived evidence."
            actionLabel="Go to Routine"
            onAction={() => setRoute("routine")}
          />
        )
      ) : null}

      {/* ====================================================================== */}
      {/* TAB 4: ROUTINES (SCREEN 05)                                             */}
      {/* ====================================================================== */}
      {activeTab === "routines" ? (
        activeRoutines.length === 0 && pastRoutines.length === 0 ? (
          <ProfileEmpty
            title="No routines yet"
            reason="Build a morning or evening routine and it will show up on your profile."
            actionLabel="Create a Routine"
            onAction={() => setCreateRoutineModalOpen(true)}
          />
        ) : (
        <div className="space-y-5 pt-4">
          {/* Active Routines */}
          <section className="space-y-3">
            <h2 className="font-editorial text-[21px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
              Active Routines ({activeRoutines.length})
            </h2>

            <div className="space-y-3">
              {activeRoutines.map((routine) => {
                const totalDays = routine.totalDays ?? 30;
                const pct = computeRoutineProgressPct(routine);
                return (
                  <button
                    key={routine.id}
                    type="button"
                    onClick={() => setRoute("routine")}
                    className="w-full rounded-[20px] bg-gradient-to-r from-[#FAF2F2] via-[#FCF8F8] to-[#F3E7E7] dark:from-[#120C0E] dark:via-[#120C0E] dark:to-[#181013] border border-[#EFE2E2] dark:border-[#261C1F] p-3 flex items-center gap-3.5 text-left hover:border-[#690719]/50 dark:hover:border-[#3A2B30] transition-colors cursor-pointer"
                  >
                    <SafeImage
                      src={
                        routine.coverImage ??
                        routine.steps[0]?.image ??
                        HOME_VISUALS.creamThumb
                      }
                      alt={routine.title}
                      className="w-20 h-20 rounded-[14px] object-cover shrink-0 bg-white dark:bg-[#1B1316]"
                    />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        {routine.timeOfDay === "Evening" ? (
                          <Moon
                            size={14}
                            className="text-[#690719] dark:text-[#D1687A] shrink-0"
                          />
                        ) : (
                          <Sun
                            size={14}
                            className="text-[#690719] dark:text-[#D1687A] shrink-0"
                          />
                        )}
                        <h3 className="font-editorial text-[19px] font-bold text-[#22070B] dark:text-[#F5F3F2] truncate">
                          {routine.title}
                        </h3>
                      </div>
                      <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] tabular-nums">
                        Day {routine.dayCount} of {totalDays}
                      </p>
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-1.5 rounded-full bg-[#E5D4D6] dark:bg-[#1B1316] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#690719] dark:bg-[#7A0B20]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[12px] font-semibold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                          {pct}%
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Past / Planned Routines */}
          {pastRoutines.length > 0 ? (
            <section className="space-y-2.5">
              <h2 className="font-editorial text-[21px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                Past Routines ({pastRoutines.length})
              </h2>

              <div className="space-y-2.5">
                {pastRoutines.map((routine) => (
                  <button
                    key={routine.id}
                    type="button"
                    onClick={() => setRoute("routine")}
                    className="w-full rounded-[18px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] px-3 py-2.5 flex items-center gap-3 text-left hover:border-[#690719]/50 dark:hover:border-[#3A2B30] transition-colors cursor-pointer"
                  >
                    <SafeImage
                      src={routine.coverImage ?? HOME_VISUALS.creamThumb}
                      alt={routine.title}
                      className="w-13 h-13 rounded-[12px] object-cover shrink-0 bg-white dark:bg-[#1B1316]"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2] truncate">
                        {routine.title}
                      </h3>
                      <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] tabular-nums">
                        {routine.status === "planned"
                          ? `Planned · ${routine.totalDays ?? 21} days`
                          : `Completed · ${routine.dayCount} days`}
                      </p>
                    </div>
                    <ChevronRight
                      size={17}
                      className="text-[#6B575A] dark:text-[#A8A1A2] shrink-0"
                    />
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          <button
            type="button"
            onClick={() => setCreateRoutineModalOpen(true)}
            className="w-full min-h-[48px] rounded-full bg-[#F8EEEE] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] text-[#690719] dark:text-[#F5F3F2] text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#F2E2E2] dark:hover:bg-[#241A1D] transition-colors"
          >
            <Plus size={16} />
            <span>Create a Routine</span>
          </button>
        </div>
        )
      ) : null}

      {/* ====================================================================== */}
      {/* TAB 5: SHELF (SCREEN 06)                                               */}
      {/* ====================================================================== */}
      {activeTab === "shelf" ? (
        <div className="space-y-4 pt-4">
          {/* My Shelf Verified Banner */}
          <div className="rounded-[20px] bg-gradient-to-r from-[#FAF2F2] via-[#FCF7F7] to-[#EFE1E2] dark:from-[#120C0E] dark:via-[#120C0E] dark:to-[#181013] border border-[#EFE2E2] dark:border-[#261C1F] px-4 py-4 flex items-center justify-between gap-3 overflow-hidden">
            <div className="space-y-1 max-w-[65%]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="font-editorial text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                  My Shelf
                </h2>
                <BadgeCheck
                  size={15}
                  className="text-white fill-[#690719] dark:fill-[#7A0B20] dark:text-[#F5F3F2]"
                />
                <span className="px-2 py-0.5 rounded-full bg-[#FFFFFF] dark:bg-[#1B1316] dark:border dark:border-[#261C1F] text-[11px] font-semibold text-[#690719] dark:text-[#D1687A]">
                  Verified
                </span>
              </div>
              <p className="text-[12px] text-[#5B484B] dark:text-[#A8A1A2] leading-snug">
                The beauty products I own, use and build my routines with.
              </p>
            </div>

            <div className="flex items-center -space-x-2 shrink-0">
              {shelf.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="w-11 h-14 rounded-[10px] bg-white p-0.5 shadow-sm overflow-hidden border border-[#EFE2E2] dark:border-[#2C2023]"
                >
                  <SafeImage
                    src={item.image}
                    alt={item.productName}
                    className="w-full h-full object-cover rounded-[8px]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Shelf Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {shelfCategories.map((cat) => {
              const active = shelfCategoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setShelfCategoryFilter(cat.id)}
                  className={`min-h-[34px] px-3.5 py-1 rounded-full text-[12px] font-semibold whitespace-nowrap cursor-pointer tabular-nums ${
                    active
                      ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2]"
                      : "bg-[#FAF2F2] dark:bg-[#120C0E] dark:border dark:border-[#261C1F] text-[#6B575A] dark:text-[#A8A1A2]"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* 3-Column Product Grid */}
          {filteredShelf.length === 0 ? (
            <ProfileEmpty
              title="No products in this category"
              reason="Add products you own to show what sits on your daily shelf."
              actionLabel="Add Product to Shelf"
              onAction={() => openAddShelfModal()}
            />
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {filteredShelf.map((item) => (
                <div key={item.id} className="space-y-1.5">
                  <div className="aspect-[4/4.4] rounded-[16px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-2 relative overflow-hidden group">
                    <button
                      type="button"
                      onClick={() =>
                        navigateContext({ type: "product", id: item.productId })
                      }
                      className="w-full h-full cursor-pointer"
                    >
                      <SafeImage
                        src={item.image}
                        alt={item.productName}
                        className="w-full h-full object-cover rounded-[10px] group-hover:scale-105 transition-transform"
                      />
                    </button>

                    <button
                      type="button"
                      aria-label={`Toggle verified status for ${item.productName}`}
                      onClick={() => toggleShelfVerification(item.id)}
                      className={`absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                        item.verifiedShelf
                          ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2]"
                          : "bg-white/90 dark:bg-[#1B1316]/90 border border-[#D4BFC2] dark:border-[#2C2023] text-transparent"
                      }`}
                    >
                      <Check size={11} strokeWidth={2.8} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      navigateContext({ type: "product", id: item.productId })
                    }
                    className="w-full text-left cursor-pointer"
                  >
                    <p className="text-[12px] font-bold text-[#22070B] dark:text-[#F5F3F2] truncate">
                      {item.brand}
                    </p>
                    <p className="text-[11px] text-[#6B575A] dark:text-[#A8A1A2] truncate">
                      {item.productName}
                    </p>
                  </button>
                </div>
              ))}
            </div>
          )}

          {filteredShelf.length > 0 ? (
            <button
              type="button"
              onClick={() => openAddShelfModal()}
              className="w-full min-h-[48px] rounded-full bg-[#F8EEEE] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] text-[#690719] dark:text-[#F5F3F2] text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#F2E2E2] dark:hover:bg-[#241A1D] transition-colors"
            >
              <Plus size={16} />
              <span>Add Product to Shelf</span>
            </button>
          ) : null}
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
      <div className="min-h-[calc(100vh-88px)] flex items-center justify-center px-6 py-12 bg-[#FAF7F7] dark:bg-[#121212]">
        <div className="w-full max-w-sm text-center">
          <div className="mx-auto mb-5 w-[72px] h-[72px] rounded-full bg-white dark:bg-[#1C1C1C] text-[#7D1A24] dark:text-[#C4949B] flex items-center justify-center border border-black/[0.08] dark:border-white/[0.08]">
            <User size={28} strokeWidth={1.7} />
          </div>
          <h1 className="text-[20px] font-semibold tracking-tight text-[#141213] dark:text-[#F5F3F2]">
            Your profile
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[#66666B] dark:text-[#8E8E93]">
            Log in to keep your Shelf, share Moments, and follow people whose skin matches yours.
          </p>

          <div className="mt-7 space-y-2.5">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true, "signup_identity")}
              className="w-full min-h-[46px] rounded-full bg-[#8B1E2B] hover:opacity-95 text-white font-semibold text-[15px] transition-opacity cursor-pointer"
            >
              Create account
            </button>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true, "login")}
              className="w-full min-h-[46px] rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2] font-semibold text-[15px] transition-colors cursor-pointer"
            >
              Log in
            </button>
          </div>

          <p className="mt-6 text-[12px] text-[#66666B] dark:text-[#8E8E93]">
            You can continue browsing Unmask without an account.
          </p>
        </div>
      </div>
    );
  }

  return <CreatorProfileExperience mode="self" />;
}
