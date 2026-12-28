import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Camera,
  Check,
  ChevronRight,
  Droplets,
  Eye,
  FileText,
  Flag,
  Grid3x3,
  Heart,
  LogOut,
  MapPin,
  Maximize2,
  MessageCircle,
  MoreHorizontal,
  Package,
  Pause,
  Pin,
  Play,
  Plus,
  Repeat2,
  Route,
  Search,
  Send,
  Settings,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import {
  AuthorAvatar,
  BrandMuseBadge,
  SafeImage,
  formatCompactCount,
} from "@/components/ui/Primitives";
import { VideoCommentSheet } from "@/components/sheets/VideoCommentSheet";
import { MomentMediaStage } from "@/components/moments/MomentMediaStage";
import { MomentThumb } from "@/components/moments/MomentThumb";
import { formatClock } from "@/components/moments/momentMedia";
import { supabase } from "@/services/authClient";
import {
  loadFollowCounts,
  searchPublicProfiles,
} from "@/services/momentEngagementService";
import {
  listMySavedCirclePosts,
  toggleCircleReaction,
  type SavedCirclePost,
} from "@/services/circleService";
import { getPublicProfiles } from "@/services/publicProfiles";
import { CATALOG_PRODUCTS, HOME_VISUALS } from "@/data/runtimeData";
import { useModerationStore } from "@/store/useModerationStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import {
  getTotalCommentsCount,
  useVideoCommentsStore,
} from "@/store/useVideoCommentsStore";
import type {
  CreatorProfile,
  PulseMoment,
  Routine,
  ShelfItem,
  TrackedJourney,
} from "@/types/unmask";

/** Single flag to re-enable profile location chip display later without deleting data or edit code. */
export const SHOW_PROFILE_LOCATION = false;

type ProfileContentTab = "moments" | "reposts" | "journeys" | "routines" | "shelf";
type MomentDetailMode = "moment" | "experience";

type FollowListUser = {
  id: string;
  name: string;
  handle: string;
  avatar: string;
};

type ExtendedMoment = PulseMoment & {
  visibility?: "public" | "private" | "followers" | "circle";
  pinnedAt?: string | null;
  isPinned?: boolean;
};

type ExtendedRoutine = Routine & {
  visibility?: "public" | "private" | "followers" | "circle";
};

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
  if (!value || value.toLowerCase() === "unknown") return "";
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

/** Four thin rose L-shaped corner marks (Unmask signature bracket frame). */
function BracketCorners({ size = "md" }: { size?: "sm" | "md" }) {
  const dim = size === "sm" ? "w-2.5 h-2.5" : "w-3.5 h-3.5";
  const stroke = "border-[#7D1A24] dark:border-[#C4949B]";
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className={`absolute top-0 left-0 ${dim} border-t-[1.5px] border-l-[1.5px] ${stroke}`} />
      <span className={`absolute top-0 right-0 ${dim} border-t-[1.5px] border-r-[1.5px] ${stroke}`} />
      <span className={`absolute bottom-0 left-0 ${dim} border-b-[1.5px] border-l-[1.5px] ${stroke}`} />
      <span className={`absolute bottom-0 right-0 ${dim} border-b-[1.5px] border-r-[1.5px] ${stroke}`} />
    </span>
  );
}

function isTaggedMoment(m: PulseMoment): boolean {
  return Boolean(m.productId || m.productTags?.length || m.journeyId || m.routineId);
}

function ProfileEmpty({
  Icon = Grid3x3,
  title,
  reason,
  actionLabel,
  onAction,
}: {
  Icon?: typeof Grid3x3;
  title: string;
  reason?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="px-6 pt-6 pb-4 text-center">
      <div className="mx-auto w-12 h-12 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center text-[#7D1A24] dark:text-[#C4949B]">
        <Icon size={20} strokeWidth={1.75} />
      </div>
      <h3 className="mt-2.5 text-[16px] font-semibold tracking-[-0.01em] text-[#141213] dark:text-[#F5F3F2]">
        {title}
      </h3>
      {reason ? (
        <p className="mt-1 mx-auto max-w-[260px] text-[13px] leading-[1.4] text-[#66666B] dark:text-[#8E8E93]">
          {reason}
        </p>
      ) : null}
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-3.5 min-h-[44px] px-5 rounded-full bg-[#8B1E2B] text-white text-[14px] font-semibold cursor-pointer hover:opacity-95 transition-opacity motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F7] dark:focus-visible:ring-offset-[#121212]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading profile"
      className="max-w-[640px] mx-auto pb-[calc(156px+env(safe-area-inset-bottom,0px))] lg:pb-12 px-4 sm:px-6 animate-pulse motion-reduce:animate-none"
    >
      <div className="h-[52px] flex items-center justify-between">
        <span className="w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/[0.08]" />
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/[0.08]" />
          <span className="w-9 h-9 rounded-full bg-black/[0.06] dark:bg-white/[0.08]" />
        </div>
      </div>

      <div className="mt-2 flex flex-col items-center">
        <div className="w-[104px] h-[104px] rounded-full bg-black/[0.07] dark:bg-white/[0.09]" />
        <div className="mt-3 h-5 w-36 rounded-full bg-black/[0.07] dark:bg-white/[0.09]" />
        <div className="mt-2 h-3.5 w-24 rounded-full bg-black/[0.05] dark:bg-white/[0.06]" />

        <div className="w-full mt-4 grid grid-cols-4 gap-2 py-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <div className="h-4 w-9 rounded bg-black/[0.07] dark:bg-white/[0.09]" />
              <div className="h-3 w-12 rounded bg-black/[0.05] dark:bg-white/[0.06]" />
            </div>
          ))}
        </div>

        <div className="w-full mt-3 flex items-center gap-2">
          <div className="flex-1 h-[44px] rounded-full bg-black/[0.06] dark:bg-white/[0.08]" />
          <div className="flex-1 h-[44px] rounded-full bg-black/[0.06] dark:bg-white/[0.08]" />
          <div className="w-[44px] h-[44px] rounded-full bg-black/[0.06] dark:bg-white/[0.08]" />
        </div>
      </div>

      <div className="mt-4 -mx-4 sm:-mx-6 lg:mx-0 grid grid-cols-5 border-b border-black/[0.08] dark:border-white/[0.08] pb-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex flex-col items-center gap-1.5 py-2">
            <div className="w-4 h-4 rounded bg-black/[0.06] dark:bg-white/[0.08]" />
            <div className="h-2.5 w-10 rounded bg-black/[0.05] dark:bg-white/[0.06]" />
          </div>
        ))}
      </div>

      <div className="mt-2 -mx-4 sm:-mx-6 lg:mx-0 grid grid-cols-3 gap-[2px]">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="aspect-[3/4] rounded-[12px] bg-black/[0.06] dark:bg-white/[0.08]"
          />
        ))}
      </div>
    </div>
  );
}

export function ProfileErrorState({
  onRetry,
  onBack,
}: {
  onRetry?: () => void;
  onBack?: () => void;
}) {
  return (
    <div className="max-w-[640px] mx-auto px-4 sm:px-6 pb-[calc(156px+env(safe-area-inset-bottom,0px))]">
      {onBack ? (
        <header className="h-[52px] flex items-center">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="w-11 h-11 -ml-1.5 rounded-full flex items-center justify-center text-[#141213] dark:text-[#F5F3F2] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <span className="w-9 h-9 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center">
              <ArrowLeft size={18} strokeWidth={1.9} />
            </span>
          </button>
        </header>
      ) : null}
      <div className="pt-16 text-center space-y-3">
        <div className="mx-auto w-12 h-12 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center text-[#7D1A24] dark:text-[#C4949B]">
          <User size={20} strokeWidth={1.75} />
        </div>
        <h2 className="text-[17px] font-semibold text-[#141213] dark:text-[#F5F3F2]">
          We couldn&apos;t load this profile. Try again.
        </h2>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] px-6 rounded-full bg-[#8B1E2B] text-white text-[14px] font-semibold cursor-pointer hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            Try again
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function ProfileUnavailableState({ onBack }: { onBack?: () => void }) {
  return (
    <div className="max-w-[640px] mx-auto px-4 sm:px-6 pb-[calc(156px+env(safe-area-inset-bottom,0px))]">
      {onBack ? (
        <header className="h-[52px] flex items-center">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="w-11 h-11 -ml-1.5 rounded-full flex items-center justify-center text-[#141213] dark:text-[#F5F3F2] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <span className="w-9 h-9 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center">
              <ArrowLeft size={18} strokeWidth={1.9} />
            </span>
          </button>
        </header>
      ) : null}
      <div className="pt-16 text-center space-y-3">
        <div className="mx-auto w-12 h-12 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center text-[#66666B] dark:text-[#8E8E93]">
          <User size={20} strokeWidth={1.75} />
        </div>
        <h2 className="text-[17px] font-semibold text-[#141213] dark:text-[#F5F3F2]">
          This profile isn&apos;t available
        </h2>
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-6 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2] text-[14px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            Go back
          </button>
        ) : null}
      </div>
    </div>
  );
}

function ProfileMomentGrid({
  items,
  isOwner = false,
  draftCount = 0,
  onOpenDrafts,
  onOpen,
}: {
  items: ExtendedMoment[];
  isOwner?: boolean;
  draftCount?: number;
  onOpenDrafts?: () => void;
  onOpen: (id: string) => void;
}) {
  const ordered = useMemo(() => {
    const pinned: ExtendedMoment[] = [];
    const regular: ExtendedMoment[] = [];
    for (const item of items) {
      if ((item.isPinned || item.pinnedAt) && pinned.length < 3) {
        pinned.push(item);
      } else {
        regular.push(item);
      }
    }
    return { pinnedIds: new Set(pinned.map((m) => m.id)), list: [...pinned, ...regular] };
  }, [items]);

  return (
    <div className="-mx-4 sm:-mx-6 lg:mx-0 grid grid-cols-3 gap-[2px]">
      {isOwner && draftCount > 0 && onOpenDrafts ? (
        <button
          type="button"
          onClick={onOpenDrafts}
          aria-label={`Open drafts (${draftCount})`}
          className="relative w-full aspect-[3/4] rounded-[12px] overflow-hidden bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex flex-col items-center justify-center gap-1.5 text-[#141213] dark:text-[#F5F3F2] cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
        >
          <FileText size={20} strokeWidth={1.8} className="text-[#7D1A24] dark:text-[#C4949B]" />
          <span className="text-[12px] font-semibold tabular-nums">
            Drafts: {draftCount}
          </span>
        </button>
      ) : null}

      {ordered.list.map((moment) => {
        const viewsLabel = formatCompactCount(moment.viewsCount ?? moment.likes);
        const isPinned = ordered.pinnedIds.has(moment.id);
        const tagged = isTaggedMoment(moment);
        return (
          <button
            key={moment.id}
            type="button"
            onClick={() => onOpen(moment.id)}
            aria-label={`Open ${moment.caption || "moment"}`}
            className="relative w-full aspect-[3/4] rounded-[12px] overflow-hidden bg-[#EFEAE9] dark:bg-[#1C1C1C] group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <MomentThumb
              src={moment.media}
              mediaType={moment.mediaType}
              alt={moment.caption}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />
            {isPinned ? (
              <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#8B1E2B] text-white text-[12px] font-semibold leading-none">
                <Pin size={10} className="shrink-0" />
                <span>Pinned</span>
              </span>
            ) : null}
            <span className="absolute left-1.5 bottom-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/45 backdrop-blur-sm text-white text-[12px] font-semibold leading-none tabular-nums">
              <Eye size={11} className="shrink-0" />
              <span>{viewsLabel}</span>
            </span>
            {tagged ? <BracketCorners size="sm" /> : null}
          </button>
        );
      })}
    </div>
  );
}

function ProfileJourneyGrid({
  items,
  onOpen,
}: {
  items: TrackedJourney[];
  onOpen: (id: string) => void;
}) {
  return (
    <div className="-mx-4 sm:-mx-6 lg:mx-0 grid grid-cols-3 gap-[2px]">
      {items.map((journey) => (
        <button
          key={journey.id}
          type="button"
          onClick={() => onOpen(journey.id)}
          aria-label={`Open journey ${journey.title}`}
          className="relative w-full aspect-[3/4] rounded-[12px] overflow-hidden bg-[#EFEAE9] dark:bg-[#1C1C1C] group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
        >
          <SafeImage
            src={journey.milestones[journey.milestones.length - 1]?.photo ?? journey.image}
            alt={journey.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none" />
          <span className="absolute left-1.5 right-1.5 bottom-6 text-left text-[12px] font-semibold text-white leading-tight line-clamp-2">
            {journey.title}
          </span>
          <span className="absolute left-1.5 bottom-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/45 backdrop-blur-sm text-white text-[12px] font-semibold leading-none tabular-nums">
            <Route size={10} className="shrink-0" />
            <span>{journey.milestones.length}</span>
          </span>
          <BracketCorners size="sm" />
        </button>
      ))}
    </div>
  );
}

function ProfileRoutineGrid({
  items,
  onOpen,
}: {
  items: ExtendedRoutine[];
  onOpen: (routine: ExtendedRoutine) => void;
}) {
  return (
    <div className="-mx-4 sm:-mx-6 lg:mx-0 grid grid-cols-3 gap-[2px]">
      {items.map((routine) => (
        <button
          key={routine.id}
          type="button"
          onClick={() => onOpen(routine)}
          aria-label={`Open routine ${routine.title}`}
          className="relative w-full aspect-[3/4] rounded-[12px] overflow-hidden bg-[#EFEAE9] dark:bg-[#1C1C1C] group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
        >
          <SafeImage
            src={
              routine.coverImage ??
              routine.steps[0]?.image ??
              HOME_VISUALS.creamThumb
            }
            alt={routine.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none" />
          <span className="absolute left-1.5 right-1.5 bottom-6 text-left text-[12px] font-semibold text-white leading-tight line-clamp-2">
            {routine.title}
          </span>
          <span className="absolute left-1.5 bottom-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/45 backdrop-blur-sm text-white text-[12px] font-semibold leading-none tabular-nums">
            <Play size={10} className="fill-white shrink-0" />
            <span>{formatCompactCount(routine.participantsCount)}</span>
          </span>
          <BracketCorners size="sm" />
        </button>
      ))}
    </div>
  );
}

function ProfileShelfGrid({
  items,
  isOwner,
  onOpenProduct,
  onToggleVerify,
}: {
  items: ShelfItem[];
  isOwner: boolean;
  onOpenProduct: (productId: string) => void;
  onToggleVerify: (id: string) => void;
}) {
  return (
    <div className="-mx-4 sm:-mx-6 lg:mx-0 grid grid-cols-3 gap-[2px]">
      {items.map((item) => (
        <div
          key={item.id}
          className="relative aspect-[3/4] rounded-[12px] overflow-hidden bg-white dark:bg-[#1C1C1C] border border-black/[0.06] dark:border-white/[0.06] group"
        >
          <button
            type="button"
            onClick={() => onOpenProduct(item.productId)}
            aria-label={`Open ${item.productName}`}
            className="w-full h-full flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <div className="flex-1 w-full bg-[#FAF7F7] dark:bg-[#1C1C1C] p-2 overflow-hidden flex items-center justify-center">
              <SafeImage
                src={item.image}
                alt={item.productName}
                className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300 motion-reduce:transition-none"
              />
            </div>
            <div className="w-full px-1.5 py-1.5 bg-white dark:bg-[#1C1C1C] border-t border-black/[0.05] dark:border-white/[0.06] text-left">
              <p className="text-[12px] font-medium text-[#141213] dark:text-[#F5F3F2] truncate leading-tight">
                {item.productName}
              </p>
            </div>
          </button>
          {isOwner ? (
            <button
              type="button"
              aria-label={`Toggle verified status for ${item.productName}`}
              onClick={() => onToggleVerify(item.id)}
              className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] ${
                item.verifiedShelf
                  ? "bg-[#8B1E2B] text-white"
                  : "bg-white/90 dark:bg-[#1C1C1C]/90 border border-black/[0.15] dark:border-white/[0.2] text-transparent"
              }`}
            >
              <Check size={12} strokeWidth={2.5} />
            </button>
          ) : null}
          <BracketCorners size="sm" />
        </div>
      ))}
    </div>
  );
}

interface CreatorProfileExperienceProps {
  mode: "self" | "creator";
  creator?: CreatorProfile;
  onBack?: () => void;
  loading?: boolean;
  error?: boolean;
  unavailable?: boolean;
  onRetry?: () => void;
}

export function CreatorProfileExperience({
  mode,
  creator,
  onBack,
  loading = false,
  error = false,
  unavailable = false,
  onRetry,
}: CreatorProfileExperienceProps) {
  const [activeTab, setActiveTab] = useState<ProfileContentTab>("moments");
  const [selectedMomentId, setSelectedMomentId] = useState<string | null>(null);
  const [momentMode, setMomentMode] = useState<MomentDetailMode>("moment");
  const [commentDrawerOpen, setCommentDrawerOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [clipTime, setClipTime] = useState({ current: 0, duration: 0 });
  const momentVideoRef = useRef<HTMLVideoElement | null>(null);
  const momentAudioRef = useRef<HTMLAudioElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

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
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [bioExpanded, setBioExpanded] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [savedSheetOpen, setSavedSheetOpen] = useState(false);
  const [draftsSheetOpen, setDraftsSheetOpen] = useState(false);
  const [findPeopleOpen, setFindPeopleOpen] = useState(false);
  const [findPeopleQuery, setFindPeopleQuery] = useState("");
  const [findPeopleResults, setFindPeopleResults] = useState<FollowListUser[]>([]);
  const [findPeopleLoading, setFindPeopleLoading] = useState(false);
  const [followSheet, setFollowSheet] = useState<"followers" | "following" | null>(null);
  const [followSheetUsers, setFollowSheetUsers] = useState<FollowListUser[]>([]);
  const [followSheetLoading, setFollowSheetLoading] = useState(false);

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

  const [shelfCategoryFilter, setShelfCategoryFilter] = useState<string>("All");

  const profile = useUnmaskStore((s) => s.profile);
  const updateProfile = useUnmaskStore((s) => s.updateProfile);
  const creators = useUnmaskStore((s) => s.creators);
  const moments = useUnmaskStore((s) => s.moments);
  const momentDrafts = useUnmaskStore((s) => s.momentDrafts);
  const deleteMomentDraft = useUnmaskStore((s) => s.deleteMomentDraft);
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
    const owned = (moments as ExtendedMoment[]).filter((m) =>
      mode === "self" ? m.isYours || m.creatorId === targetId : m.creatorId === targetId,
    );
    return owned.filter((m) => {
      if (removedContentIds[m.id]) return false;
      if (mode !== "self" && m.visibility === "private") return false;
      return true;
    });
  }, [moments, mode, targetId, removedContentIds]);

  const repostedList = useMemo(() => {
    return (moments as ExtendedMoment[]).filter((m) => {
      if (!repostedMoments[m.id] || removedContentIds[m.id]) return false;
      if (mode !== "self" && m.visibility === "private") return false;
      return true;
    });
  }, [moments, repostedMoments, removedContentIds, mode]);

  const savedList = useMemo(() => {
    if (mode !== "self") return [];
    return moments.filter((m) => savedMoments[m.id] && !removedContentIds[m.id]);
  }, [moments, savedMoments, removedContentIds, mode]);

  const [savedCirclePosts, setSavedCirclePosts] = useState<SavedCirclePost[]>([]);
  const [savedCircleLoading, setSavedCircleLoading] = useState(false);

  useEffect(() => {
    if (mode !== "self" || !savedSheetOpen) return;
    let cancelled = false;
    setSavedCircleLoading(true);
    void listMySavedCirclePosts()
      .then((rows) => {
        if (!cancelled) setSavedCirclePosts(rows);
      })
      .catch((err) => {
        console.error("Could not load saved circle posts", err);
      })
      .finally(() => {
        if (!cancelled) setSavedCircleLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, savedSheetOpen]);

  const profileJourneys = useMemo(() => {
    return journeys.filter((j) => {
      if (j.authorId !== targetId) return false;
      if (mode !== "self" && j.visibility === "private") return false;
      return true;
    });
  }, [journeys, targetId, mode]);

  const profileRoutines = useMemo(() => {
    return (routines as ExtendedRoutine[]).filter((r) => {
      if (r.creatorId !== targetId) return false;
      if (mode !== "self" && (r.lifecycleStatus === "draft" || r.visibility === "private")) {
        return false;
      }
      return true;
    });
  }, [routines, targetId, mode]);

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

  // Load followers / following list when stat sheet opens
  useEffect(() => {
    if (!followSheet || !targetId) return;
    let cancelled = false;
    setFollowSheetLoading(true);
    setFollowSheetUsers([]);
    const run = async () => {
      if (!supabase) return [];
      const col = followSheet === "followers" ? "follower_id" : "followee_id";
      const match = followSheet === "followers" ? "followee_id" : "follower_id";
      const { data, error: qErr } = await supabase
        .from("profile_follows")
        .select(col)
        .eq(match, targetId)
        .limit(50);
      if (qErr || !data?.length) return [];
      const ids = data.map((row) => String((row as Record<string, unknown>)[col]));
      const map = await getPublicProfiles(supabase, ids);
      return ids.map((id) => {
        const local = creators.find((c) => c.id === id);
        const pub = map.get(id);
        return {
          id,
          name: pub?.displayName || local?.name || "Member",
          handle: local?.handle || "",
          avatar: pub?.avatarUrl || local?.avatar || "",
        };
      });
    };
    void run()
      .then((rows) => {
        if (!cancelled) setFollowSheetUsers(rows);
      })
      .catch(() => {
        if (!cancelled) setFollowSheetUsers([]);
      })
      .finally(() => {
        if (!cancelled) setFollowSheetLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [followSheet, targetId, creators]);

  // Find people search
  useEffect(() => {
    if (!findPeopleOpen) return;
    const term = findPeopleQuery.trim();
    if (!term) {
      setFindPeopleResults(
        creators
          .filter((c) => c.id !== profile.id)
          .slice(0, 12)
          .map((c) => ({
            id: c.id,
            name: c.name,
            handle: c.handle,
            avatar: c.avatar,
          })),
      );
      setFindPeopleLoading(false);
      return;
    }
    let cancelled = false;
    setFindPeopleLoading(true);
    const timer = window.setTimeout(() => {
      void searchPublicProfiles(term)
        .then((rows) => {
          if (!cancelled) {
            setFindPeopleResults(
              rows
                .filter((r) => r.id !== profile.id)
                .map((r) => ({
                  id: r.id,
                  name: r.name,
                  handle: r.handle,
                  avatar: r.avatar,
                })),
            );
          }
        })
        .catch(() => {
          if (!cancelled) {
            const lower = term.toLowerCase();
            setFindPeopleResults(
              creators
                .filter(
                  (c) =>
                    c.id !== profile.id &&
                    (c.name.toLowerCase().includes(lower) ||
                      c.handle.toLowerCase().includes(lower)),
                )
                .map((c) => ({
                  id: c.id,
                  name: c.name,
                  handle: c.handle,
                  avatar: c.avatar,
                })),
            );
          }
        })
        .finally(() => {
          if (!cancelled) setFindPeopleLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [findPeopleOpen, findPeopleQuery, creators, profile.id]);

  // Dismiss open sheets on Escape
  useEffect(() => {
    const hasSheet = photoMenuOpen || savedSheetOpen || draftsSheetOpen || findPeopleOpen || followSheet !== null;
    if (!hasSheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPhotoMenuOpen(false);
        setSavedSheetOpen(false);
        setDraftsSheetOpen(false);
        setFindPeopleOpen(false);
        setFollowSheet(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [photoMenuOpen, savedSheetOpen, draftsSheetOpen, findPeopleOpen, followSheet]);

  const showNotice = (text: string) => {
    setProfileNotice(text);
    window.setTimeout(() => setProfileNotice(null), 2400);
  };

  const handlePhotoFileChange = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === "string" ? reader.result : "";
      if (url) {
        updateProfile({ avatarUrl: url });
        setPhotoMenuOpen(false);
        showNotice("Profile photo updated.");
      }
    };
    reader.readAsDataURL(file);
  };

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

  if (loading) return <ProfileSkeleton />;
  if (error) return <ProfileErrorState onRetry={onRetry} onBack={onBack} />;
  if (unavailable) return <ProfileUnavailableState onBack={onBack} />;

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
  return (
    <div className="max-w-[640px] mx-auto pb-[calc(156px+env(safe-area-inset-bottom,0px))] lg:pb-12 px-4 sm:px-6">
      {/* Hidden input for owner avatar upload */}
      {mode === "self" ? (
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handlePhotoFileChange(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      ) : null}

      {/* Top Bar: Back arrow left, add-person (owner) + ... right, no title text */}
      <header className="sticky top-0 z-30 h-[52px] -mx-4 sm:-mx-6 lg:mx-0 px-4 sm:px-6 lg:px-0 flex items-center justify-between bg-[#FAF7F7]/95 dark:bg-[#121212]/95 backdrop-blur-md">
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

        <div className="flex items-center gap-0.5 -mr-1.5">
          {mode === "self" ? (
            <button
              type="button"
              onClick={() => setFindPeopleOpen(true)}
              aria-label="Find people"
              className="w-11 h-11 rounded-full flex items-center justify-center text-[#141213] dark:text-[#F5F3F2] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
            >
              <span className="w-9 h-9 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center">
                <UserPlus size={17} strokeWidth={1.9} />
              </span>
            </button>
          ) : null}

          <div ref={profileMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Profile options"
              aria-expanded={menuOpen}
              className="w-11 h-11 rounded-full flex items-center justify-center text-[#141213] dark:text-[#F5F3F2] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
            >
              <span className="w-9 h-9 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center">
                <MoreHorizontal size={18} strokeWidth={1.9} />
              </span>
            </button>

            {menuOpen ? (
              <div
                role="menu"
                aria-label="Profile menu"
                className="absolute right-0 top-[calc(100%+4px)] w-52 rounded-[16px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] shadow-[0_8px_24px_rgba(0,0,0,0.08)] dark:shadow-none py-1.5 z-40"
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
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        void navigator.clipboard?.writeText(window.location.href);
                        showNotice("Profile link copied.");
                      }}
                      className="w-full min-h-[44px] px-4 text-left text-[14px] font-medium text-[#141213] dark:text-[#F5F3F2] hover:bg-[#FAF7F7] dark:hover:bg-[#262628] flex items-center gap-2 cursor-pointer"
                    >
                      <Share2 size={15} className="text-[#66666B] dark:text-[#8E8E93]" />
                      <span>Share</span>
                    </button>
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
                    <div className="my-1 border-t border-black/[0.08] dark:border-white/[0.08]" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        openReportSheet({
                          targetId,
                          targetType: "video",
                          creatorId: targetId,
                          creatorName: displayName,
                          creatorHandle: `@${handle}`,
                          creatorAvatar: avatar,
                          contentPreview: bioText || displayName,
                          fullContent: bioText || displayName,
                          contextLabel: "Profile",
                        });
                      }}
                      className="w-full min-h-[44px] px-4 text-left text-[14px] font-medium text-[#8B1E2B] dark:text-[#C4949B] hover:bg-[#FAF7F7] dark:hover:bg-[#262628] flex items-center gap-2 cursor-pointer"
                    >
                      <Flag size={15} />
                      <span>Report</span>
                    </button>
                  </>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {profileNotice ? (
        <div
          role="status"
          className="mb-2 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] px-4 py-2 text-center text-[13px] font-medium text-[#141213] dark:text-[#F5F3F2]"
        >
          {profileNotice}
        </div>
      ) : null}

      {/* Centered Identity Header */}
      <section className="flex flex-col items-center text-center pt-1.5">
        {/* 104px circular avatar with hairline border + 4 thin rose L-shaped bracket corners */}
        <div className="relative w-[104px] h-[104px] shrink-0">
          {avatar ? (
            <button
              type="button"
              onClick={() => setAvatarViewerOpen(true)}
              aria-label={`View ${displayName}'s profile picture`}
              className="relative w-[104px] h-[104px] rounded-full p-[3px] border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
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
              className="relative w-[104px] h-[104px] rounded-full flex items-center justify-center bg-[#F1ECEC] dark:bg-[#262628] text-[#8B1E2B] dark:text-[#C4949B] text-[30px] font-semibold border border-black/[0.08] dark:border-white/[0.08] select-none"
            >
              {initials}
            </div>
          )}

          <BracketCorners />

          {mode === "self" ? (
            <button
              type="button"
              onClick={() => setPhotoMenuOpen(true)}
              aria-label="Change profile photo"
              className="absolute -bottom-1 -right-1 w-11 h-11 flex items-end justify-end p-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] rounded-full"
            >
              <span className="w-7 h-7 rounded-full bg-[#8B1E2B] text-white ring-2 ring-[#FAF7F7] dark:ring-[#121212] flex items-center justify-center">
                <Plus size={15} strokeWidth={2.5} />
              </span>
            </button>
          ) : null}
        </div>

        <div className="mt-2.5 space-y-0.5">
          <div className="flex items-center justify-center gap-1.5">
            <h1 className="text-[20px] font-semibold leading-tight tracking-[-0.015em] text-[#141213] dark:text-[#F5F3F2]">
              {displayName}
            </h1>
            {isVerifiedAccount ? (
              <BadgeCheck
                size={16}
                aria-label="Verified"
                className="text-white fill-[#66666B] dark:fill-[#8E8E93] dark:text-[#121212] shrink-0"
              />
            ) : null}
          </div>
          <p className="text-[13px] leading-tight text-[#66666B] dark:text-[#8E8E93]">
            @{handle}
          </p>
        </div>

        {/* Stats Row: 4 columns, thin vertical dividers, NO horizontal lines above or below */}
        <div className="w-full mt-3 grid grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => setActiveTab("moments")}
            aria-label={`${profileMoments.length} posts`}
            className="min-h-[44px] flex flex-col items-center justify-center cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <span className="text-[17px] font-semibold leading-tight text-[#141213] dark:text-[#F5F3F2] tabular-nums">
              {formatCompactCount(profileMoments.length)}
            </span>
            <span className="text-[12px] text-[#66666B] dark:text-[#8E8E93]">Posts</span>
          </button>

          <button
            type="button"
            onClick={() => setFollowSheet("followers")}
            aria-label={`${followCounts.followers} followers`}
            className="min-h-[44px] flex flex-col items-center justify-center border-l border-black/[0.08] dark:border-white/[0.08] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <span className="text-[17px] font-semibold leading-tight text-[#141213] dark:text-[#F5F3F2] tabular-nums">
              {followersDisplay}
            </span>
            <span className="text-[12px] text-[#66666B] dark:text-[#8E8E93]">Followers</span>
          </button>

          <button
            type="button"
            onClick={() => setFollowSheet("following")}
            aria-label={`${followingCount} following`}
            className="min-h-[44px] flex flex-col items-center justify-center border-l border-black/[0.08] dark:border-white/[0.08] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <span className="text-[17px] font-semibold leading-tight text-[#141213] dark:text-[#F5F3F2] tabular-nums">
              {formatCompactCount(followingCount)}
            </span>
            <span className="text-[12px] text-[#66666B] dark:text-[#8E8E93]">Following</span>
          </button>

          <button
            type="button"
            onClick={() => showNotice(`${helpfulDisplay} helpful votes across moments.`)}
            aria-label={`${helpfulTotal} helpful`}
            className="min-h-[44px] flex flex-col items-center justify-center border-l border-black/[0.08] dark:border-white/[0.08] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
          >
            <span className="text-[17px] font-semibold leading-tight text-[#141213] dark:text-[#F5F3F2] tabular-nums">
              {helpfulDisplay}
            </span>
            <span className="text-[12px] text-[#66666B] dark:text-[#8E8E93]">Helpful</span>
          </button>
        </div>

        {/* Bio (centered, up to 3 lines with "more" toggle; zero gap if absent) */}
        {bioText ? (
          <div className="mt-2 max-w-[340px]">
            <p
              className={`text-[15px] leading-[1.42] text-[#141213] dark:text-[#E8E5E5] whitespace-pre-wrap ${
                bioExpanded ? "" : "line-clamp-3"
              }`}
            >
              {bioText}
            </p>
            {bioText.length > 105 ? (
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

        {/* Opt-in skin type chip (location gated behind SHOW_PROFILE_LOCATION) */}
        {skinLine || (SHOW_PROFILE_LOCATION && locationLine) ? (
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
            {skinLine ? (
              <button
                type="button"
                onClick={() => {
                  if (mode === "self") {
                    setNameDraft(profile.displayName);
                    setHandleDraft(profile.handle);
                    setBioDraft(profile.bio);
                    setSkinDraft(profile.skinType);
                    setEditing(true);
                  }
                }}
                aria-label={`Skin type: ${skinLine}`}
                className={`min-h-[44px] inline-flex items-center justify-center -my-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] rounded-full ${
                  mode === "self" ? "cursor-pointer" : "cursor-default"
                }`}
              >
                <span className="h-8 px-3 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] inline-flex items-center gap-1.5 text-[12px] font-medium text-[#141213] dark:text-[#F5F3F2]">
                  <Droplets size={12} className="text-[#7D1A24] dark:text-[#C4949B]" />
                  <span>{skinLine}</span>
                </span>
              </button>
            ) : null}
            {SHOW_PROFILE_LOCATION && locationLine ? (
              <span className="h-8 px-3 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] inline-flex items-center gap-1.5 text-[12px] font-medium text-[#66666B] dark:text-[#8E8E93]">
                <MapPin size={12} />
                <span>{locationLine}</span>
              </span>
            ) : null}
          </div>
        ) : null}

        {brandMuse ? (
          <div className="mt-1.5 flex flex-col items-center gap-0.5 min-w-0">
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

        {/* Action Buttons: single centered row, 44px height, 8px gaps */}
        <div className="w-full mt-3 flex items-center justify-center gap-2">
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
                className="flex-1 min-h-[44px] h-[44px] px-4 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2] text-[14px] font-semibold cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors motion-reduce:transition-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              >
                {editing ? "Close editor" : "Edit profile"}
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(window.location.href);
                  showNotice("Profile link copied.");
                }}
                className="flex-1 min-h-[44px] h-[44px] px-4 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2] text-[14px] font-semibold cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors motion-reduce:transition-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              >
                Share profile
              </button>
              <button
                type="button"
                aria-label="Saved items"
                onClick={() => setSavedSheetOpen(true)}
                className="w-[44px] h-[44px] shrink-0 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2] flex items-center justify-center cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              >
                <Bookmark size={18} strokeWidth={1.85} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => creator && toggleFollowCreator(creator.id)}
                className={`flex-1 min-h-[44px] h-[44px] px-4 rounded-full text-[14px] font-semibold cursor-pointer transition-colors motion-reduce:transition-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] ${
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
                className="flex-1 min-h-[44px] h-[44px] px-4 rounded-full border border-black/[0.08] dark:border-white/[0.08] text-[14px] font-semibold text-[#141213] dark:text-[#F5F3F2] bg-white dark:bg-[#1C1C1C] cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors motion-reduce:transition-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              >
                Message
              </button>
              <button
                type="button"
                aria-label="Share profile"
                onClick={() => {
                  void navigator.clipboard?.writeText(window.location.href);
                  showNotice("Profile link copied.");
                }}
                className="w-[44px] h-[44px] shrink-0 rounded-full border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2] bg-white dark:bg-[#1C1C1C] flex items-center justify-center cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              >
                <Share2 size={17} strokeWidth={1.85} />
              </button>
            </>
          )}
        </div>

        {mode === "self" && profile.isCreator && (
          <button
            type="button"
            onClick={() => setAppMode("creator")}
            className="w-full mt-2.5 min-h-[48px] px-3 rounded-[16px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors motion-reduce:transition-none"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#8B1E2B] text-white flex items-center justify-center shrink-0">
                <Sparkles size={15} />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#141213] dark:text-[#F5F3F2]">
                  Creator Studio
                </p>
                <p className="text-[12px] text-[#66666B] dark:text-[#8E8E93] truncate">
                  Circles, audience, and questions
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-[#66666B] dark:text-[#8E8E93] shrink-0" />
          </button>
        )}

        {editing && mode === "self" ? (
          <div className="w-full mt-3 rounded-[20px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            <label className="space-y-1 text-[12px] font-medium text-[#66666B] dark:text-[#8E8E93]">
              <span>Display name</span>
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[12px] bg-[#FAF7F7] dark:bg-[#121212] border border-black/[0.08] dark:border-white/[0.08] text-[14px] text-[#141213] dark:text-[#F5F3F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              />
            </label>
            <label className="space-y-1 text-[12px] font-medium text-[#66666B] dark:text-[#8E8E93]">
              <span>Handle</span>
              <input
                type="text"
                value={handleDraft}
                onChange={(e) => setHandleDraft(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[12px] bg-[#FAF7F7] dark:bg-[#121212] border border-black/[0.08] dark:border-white/[0.08] text-[14px] text-[#141213] dark:text-[#F5F3F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              />
            </label>
            <label className="space-y-1 text-[12px] font-medium text-[#66666B] dark:text-[#8E8E93]">
              <span>Skin context</span>
              <select
                value={skinDraft}
                onChange={(e) => setSkinDraft(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[12px] bg-[#FAF7F7] dark:bg-[#121212] border border-black/[0.08] dark:border-white/[0.08] text-[14px] text-[#141213] dark:text-[#F5F3F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              >
                {["Combination", "Dry", "Oily", "Normal", "Sensitive"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[12px] font-medium text-[#66666B] dark:text-[#8E8E93]">
              <span>Bio</span>
              <input
                type="text"
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[12px] bg-[#FAF7F7] dark:bg-[#121212] border border-black/[0.08] dark:border-white/[0.08] text-[14px] text-[#141213] dark:text-[#F5F3F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              />
            </label>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[44px] px-5 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2] text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                className="min-h-[44px] px-5 rounded-full bg-[#8B1E2B] text-white text-[13px] font-semibold cursor-pointer"
              >
                Save profile
              </button>
            </div>
          </div>
        ) : null}

        {messageModalOpen && mode === "creator" ? (
          <div className="w-full mt-3 rounded-[20px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] p-4 space-y-2.5 text-left">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-semibold text-[#141213] dark:text-[#F5F3F2]">
                Ask {displayName} about their routine
              </p>
              <button
                type="button"
                aria-label="Close message box"
                onClick={() => setMessageModalOpen(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#66666B] dark:text-[#8E8E93] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            {messageSent ? (
              <p className="text-[13px] font-medium text-[#7D1A24] dark:text-[#C4949B]">
                Note sent to {displayName}.
              </p>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={messageDraft}
                  onChange={(e) => setMessageDraft(e.target.value)}
                  placeholder="Ask about layering or skin wear..."
                  className="flex-1 min-h-[44px] px-3.5 rounded-full bg-[#FAF7F7] dark:bg-[#121212] border border-black/[0.08] dark:border-white/[0.08] text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!messageDraft.trim()) return;
                    setMessageDraft("");
                    setMessageSent(true);
                  }}
                  className="min-h-[44px] px-5 rounded-full bg-[#8B1E2B] text-white text-[13px] font-semibold cursor-pointer"
                >
                  Send
                </button>
              </div>
            )}
          </div>
        ) : null}
      </section>

      {/* Sticky 5-Tab Row directly under Top Bar */}
      <div className="sticky top-[52px] z-20 -mx-4 sm:-mx-6 lg:mx-0 mt-3 bg-[#FAF7F7]/95 dark:bg-[#121212]/95 backdrop-blur-md border-b border-black/[0.08] dark:border-white/[0.08]">
        <nav
          aria-label="Profile content sections"
          className="flex overflow-x-auto no-scrollbar"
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
                className={`relative flex-1 min-w-[70px] min-h-[48px] px-2 flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors motion-reduce:transition-none whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#8B1E2B] ${
                  active
                    ? "text-[#7D1A24] dark:text-[#C4949B]"
                    : "text-[#66666B] dark:text-[#8E8E93] hover:text-[#141213] dark:hover:text-[#F5F3F2]"
                }`}
              >
                <Icon size={18} strokeWidth={active ? 2.1 : 1.75} />
                <span className="text-[12px] font-medium leading-none">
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

      {/* Content Area */}
      <div className="pt-1">
        {activeTab === "moments" ? (
          profileMoments.length === 0 && !(mode === "self" && momentDrafts.length > 0) ? (
            mode === "self" ? (
              <ProfileEmpty
                Icon={Grid3x3}
                title="Share your first moment"
                reason="Post a morning routine, GRWM, or product check-in. It stays on your profile."
                actionLabel="Create Moment"
                onAction={() => openMomentComposer("Morning routine")}
              />
            ) : (
              <ProfileEmpty Icon={Grid3x3} title="No moments yet" />
            )
          ) : (
            <ProfileMomentGrid
              items={profileMoments}
              isOwner={mode === "self"}
              draftCount={mode === "self" ? momentDrafts.length : 0}
              onOpenDrafts={() => setDraftsSheetOpen(true)}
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
            mode === "self" ? (
              <ProfileEmpty
                Icon={Repeat2}
                title="No reposts yet"
                reason="Repost community moments you want to keep on your profile."
                actionLabel="Explore Feed"
                onAction={() => setRoute("home")}
              />
            ) : (
              <ProfileEmpty Icon={Repeat2} title="No reposts yet" />
            )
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

        {activeTab === "journeys" ? (
          profileJourneys.length === 0 ? (
            mode === "self" ? (
              <ProfileEmpty
                Icon={Route}
                title="Start your first journey"
                reason="Track how a product behaves over weeks."
                actionLabel="Go to Routine"
                onAction={() => setRoute("routine")}
              />
            ) : (
              <ProfileEmpty Icon={Route} title="No journeys yet" />
            )
          ) : (
            <ProfileJourneyGrid
              items={profileJourneys}
              onOpen={(id) => navigateContext({ type: "journey", id })}
            />
          )
        ) : null}

        {activeTab === "routines" ? (
          profileRoutines.length === 0 ? (
            mode === "self" ? (
              <ProfileEmpty
                Icon={Sun}
                title="Build your first routine"
                reason="Save a morning or evening routine to your profile."
                actionLabel="Create Routine"
                onAction={() => setCreateRoutineModalOpen(true)}
              />
            ) : (
              <ProfileEmpty Icon={Sun} title="No routines yet" />
            )
          ) : (
            <div className="space-y-3">
              <ProfileRoutineGrid
                items={profileRoutines}
                onOpen={() => setRoute("routine")}
              />
              {mode === "self" ? (
                <button
                  type="button"
                  onClick={() => setCreateRoutineModalOpen(true)}
                  className="w-full min-h-[44px] rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2] text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors motion-reduce:transition-none"
                >
                  <Plus size={16} />
                  <span>Create Routine</span>
                </button>
              ) : null}
            </div>
          )
        ) : null}

        {activeTab === "shelf" ? (
          shelf.length === 0 ? (
            mode === "self" ? (
              <ProfileEmpty
                Icon={Package}
                title="Your shelf is empty"
                reason="Add products you own or use every day."
                actionLabel="Add Product"
                onAction={() => openAddShelfModal()}
              />
            ) : (
              <ProfileEmpty Icon={Package} title="No products yet" />
            )
          ) : (
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {shelfCategories.map((cat) => {
                  const active = shelfCategoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setShelfCategoryFilter(cat.id)}
                      className={`h-8 px-3 rounded-full text-[12px] font-semibold whitespace-nowrap cursor-pointer tabular-nums transition-colors motion-reduce:transition-none ${
                        active
                          ? "bg-[#8B1E2B] text-white"
                          : "bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[#66666B] dark:text-[#8E8E93]"
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {filteredShelf.length === 0 ? (
                <ProfileEmpty
                  Icon={Package}
                  title="No products in this category"
                  reason={mode === "self" ? "Try another filter or add a product." : undefined}
                  actionLabel={mode === "self" ? "Add Product" : undefined}
                  onAction={mode === "self" ? () => openAddShelfModal() : undefined}
                />
              ) : (
                <ProfileShelfGrid
                  items={filteredShelf}
                  isOwner={mode === "self"}
                  onOpenProduct={(productId) => navigateContext({ type: "product", id: productId })}
                  onToggleVerify={(id) => toggleShelfVerification(id)}
                />
              )}

              {mode === "self" && filteredShelf.length > 0 ? (
                <button
                  type="button"
                  onClick={() => openAddShelfModal()}
                  className="w-full min-h-[44px] rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2] text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#F3EFEF] dark:hover:bg-[#262628] transition-colors motion-reduce:transition-none"
                >
                  <Plus size={16} />
                  <span>Add Product</span>
                </button>
              ) : null}
            </div>
          )
        ) : null}
      </div>

      {/* Owner Photo Change Menu Sheet */}
      {photoMenuOpen && mode === "self" ? (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Change profile photo"
          onClick={() => setPhotoMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] rounded-t-[24px] sm:rounded-[24px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] p-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] space-y-2"
          >
            <div className="flex items-center justify-between px-1 pb-1">
              <h2 className="text-[16px] font-semibold text-[#141213] dark:text-[#F5F3F2]">
                Profile photo
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPhotoMenuOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#66666B] dark:text-[#8E8E93] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="w-full min-h-[48px] px-4 rounded-[14px] bg-[#FAF7F7] dark:bg-[#121212] text-[#141213] dark:text-[#F5F3F2] text-[14px] font-semibold flex items-center gap-3 cursor-pointer"
            >
              <Camera size={18} className="text-[#7D1A24] dark:text-[#C4949B]" />
              <span>Upload new photo</span>
            </button>
            {avatar ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPhotoMenuOpen(false);
                    setAvatarViewerOpen(true);
                  }}
                  className="w-full min-h-[48px] px-4 rounded-[14px] bg-[#FAF7F7] dark:bg-[#121212] text-[#141213] dark:text-[#F5F3F2] text-[14px] font-semibold flex items-center gap-3 cursor-pointer"
                >
                  <Eye size={18} className="text-[#66666B] dark:text-[#8E8E93]" />
                  <span>View current photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateProfile({ avatarUrl: "" });
                    setPhotoMenuOpen(false);
                    showNotice("Profile photo removed.");
                  }}
                  className="w-full min-h-[48px] px-4 rounded-[14px] bg-[#FAF7F7] dark:bg-[#121212] text-[#8B1E2B] dark:text-[#C4949B] text-[14px] font-semibold flex items-center gap-3 cursor-pointer"
                >
                  <Trash2 size={18} />
                  <span>Remove photo</span>
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Owner Saved Items Sheet */}
      {savedSheetOpen && mode === "self" ? (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Saved moments"
          onClick={() => setSavedSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] max-h-[82vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-[#FAF7F7] dark:bg-[#121212] border border-black/[0.08] dark:border-white/[0.08] p-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#141213] dark:text-[#F5F3F2]">
                Saved
              </h2>
              <button
                type="button"
                aria-label="Close saved items"
                onClick={() => setSavedSheetOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#66666B] dark:text-[#8E8E93] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            {savedCircleLoading && savedList.length === 0 && savedCirclePosts.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-[#66666B] dark:text-[#8E8E93]">
                Loading saved items...
              </p>
            ) : savedList.length === 0 && savedCirclePosts.length === 0 ? (
              <ProfileEmpty
                Icon={Bookmark}
                title="Nothing saved yet"
                reason="Bookmark moments or circle posts you want to revisit privately."
              />
            ) : (
              <div className="space-y-4">
                {savedList.length > 0 ? (
                  <div>
                    {savedCirclePosts.length > 0 ? (
                      <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-[#66666B] dark:text-[#8E8E93]">
                        Moments
                      </p>
                    ) : null}
                    <div className="grid grid-cols-3 gap-[2px]">
                      {savedList.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSavedSheetOpen(false);
                            setMomentMode("moment");
                            setCommentDrawerOpen(false);
                            setSelectedMomentId(m.id);
                          }}
                          className="relative aspect-[3/4] rounded-[12px] overflow-hidden bg-[#EFEAE9] dark:bg-[#1C1C1C] cursor-pointer"
                        >
                          <MomentThumb
                            src={m.media}
                            mediaType={m.mediaType}
                            alt={m.caption}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                {savedCirclePosts.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold uppercase tracking-wide text-[#66666B] dark:text-[#8E8E93]">
                      Circle Posts
                    </p>
                    {savedCirclePosts.map((post) => (
                      <div
                        key={post.id}
                        className="flex items-start gap-3 rounded-[16px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1A1A1A] p-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSavedSheetOpen(false);
                            navigateContext({ type: "circle", id: post.circleId, postId: post.id });
                          }}
                          className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer"
                        >
                          {post.mediaUrl ? (
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[10px] bg-[#EFEAE9] dark:bg-[#2A2A2A]">
                              <MomentThumb
                                src={post.mediaUrl}
                                mediaType={post.mediaType === "video" ? "video" : "image"}
                                alt={post.body || post.authorName}
                                className="h-full w-full object-cover"
                              />
                            </div>
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold text-[#141213] dark:text-[#F5F3F2]">
                              {post.authorName}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[13px] text-[#4A4648] dark:text-[#C7C2C4]">
                              {post.body || `${post.type.charAt(0).toUpperCase() + post.type.slice(1)} post`}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label="Remove bookmark"
                          onClick={() => {
                            setSavedCirclePosts((prev) => prev.filter((item) => item.id !== post.id));
                            void toggleCircleReaction(post.id, "save").catch(() => {
                              setSavedCirclePosts((prev) => [post, ...prev]);
                            });
                          }}
                          className="shrink-0 p-1.5 text-[#D1687A] cursor-pointer"
                        >
                          <Bookmark size={18} className="fill-current" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Owner Drafts Sheet */}
      {draftsSheetOpen && mode === "self" ? (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Drafts"
          onClick={() => setDraftsSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[82vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-[#FAF7F7] dark:bg-[#121212] border border-black/[0.08] dark:border-white/[0.08] p-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#141213] dark:text-[#F5F3F2]">
                Drafts ({momentDrafts.length})
              </h2>
              <button
                type="button"
                aria-label="Close drafts"
                onClick={() => setDraftsSheetOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#66666B] dark:text-[#8E8E93] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2">
              {momentDrafts.map((draft) => (
                <div
                  key={draft.id}
                  className="rounded-[16px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] p-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setDraftsSheetOpen(false);
                      openMomentComposer(draft.formatLabel);
                    }}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <p className="text-[14px] font-semibold text-[#141213] dark:text-[#F5F3F2] truncate">
                      {draft.title || "Untitled draft"}
                    </p>
                    <p className="text-[12px] text-[#66666B] dark:text-[#8E8E93] truncate">
                      {draft.formatLabel}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete draft ${draft.title}`}
                    onClick={() => deleteMomentDraft(draft.id)}
                    className="w-10 h-10 rounded-full flex items-center justify-center text-[#66666B] dark:text-[#8E8E93] hover:text-[#8B1E2B] cursor-pointer shrink-0"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Followers / Following Sheet */}
      {followSheet ? (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={followSheet === "followers" ? "Followers" : "Following"}
          onClick={() => setFollowSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[80vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-[#FAF7F7] dark:bg-[#121212] border border-black/[0.08] dark:border-white/[0.08] p-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#141213] dark:text-[#F5F3F2] capitalize">
                {followSheet}
              </h2>
              <button
                type="button"
                aria-label={`Close ${followSheet}`}
                onClick={() => setFollowSheet(null)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#66666B] dark:text-[#8E8E93] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            {followSheetLoading ? (
              <div className="space-y-2.5 animate-pulse motion-reduce:animate-none">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3 p-2">
                    <div className="w-11 h-11 rounded-full bg-black/[0.07] dark:bg-white/[0.08]" />
                    <div className="space-y-1.5 flex-1">
                      <div className="h-3.5 w-28 rounded bg-black/[0.07] dark:bg-white/[0.08]" />
                      <div className="h-3 w-20 rounded bg-black/[0.05] dark:bg-white/[0.06]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : followSheetUsers.length === 0 ? (
              <p className="py-10 text-center text-[14px] text-[#66666B] dark:text-[#8E8E93]">
                {followSheet === "followers" ? "No followers yet." : "Not following anyone yet."}
              </p>
            ) : (
              <div className="space-y-1.5">
                {followSheetUsers.map((person) => {
                  const following = !!followedCreators[person.id];
                  const isMe = person.id === profile.id;
                  return (
                    <div
                      key={person.id}
                      className="rounded-[16px] bg-white dark:bg-[#1C1C1C] border border-black/[0.06] dark:border-white/[0.06] px-3 py-2 flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setFollowSheet(null);
                          navigateContext({ type: "creator", id: person.id });
                        }}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                      >
                        <AuthorAvatar src={person.avatar} name={person.name} className="w-11 h-11" />
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[#141213] dark:text-[#F5F3F2] truncate">
                            {person.name}
                          </p>
                          {person.handle ? (
                            <p className="text-[12px] text-[#66666B] dark:text-[#8E8E93] truncate">
                              @{person.handle}
                            </p>
                          ) : null}
                        </div>
                      </button>
                      {!isMe ? (
                        <button
                          type="button"
                          onClick={() => toggleFollowCreator(person.id)}
                          className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold cursor-pointer ${
                            following
                              ? "bg-[#FAF7F7] dark:bg-[#262628] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2]"
                              : "bg-[#8B1E2B] text-white"
                          }`}
                        >
                          {following ? "Following" : "Follow"}
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Owner Find People Sheet */}
      {findPeopleOpen && mode === "self" ? (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Find people"
          onClick={() => setFindPeopleOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[82vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-[#FAF7F7] dark:bg-[#121212] border border-black/[0.08] dark:border-white/[0.08] p-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#141213] dark:text-[#F5F3F2]">
                Find people
              </h2>
              <button
                type="button"
                aria-label="Close find people"
                onClick={() => setFindPeopleOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#66666B] dark:text-[#8E8E93] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#66666B] dark:text-[#8E8E93]" />
              <input
                type="search"
                value={findPeopleQuery}
                onChange={(e) => setFindPeopleQuery(e.target.value)}
                placeholder="Search by name or handle"
                className="w-full min-h-[44px] pl-10 pr-4 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[14px] text-[#141213] dark:text-[#F5F3F2] outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              />
            </div>
            {findPeopleLoading ? (
              <p className="py-8 text-center text-[14px] text-[#66666B] dark:text-[#8E8E93]">
                Searching…
              </p>
            ) : findPeopleResults.length === 0 ? (
              <p className="py-8 text-center text-[14px] text-[#66666B] dark:text-[#8E8E93]">
                No people found.
              </p>
            ) : (
              <div className="space-y-1.5">
                {findPeopleResults.map((person) => {
                  const following = !!followedCreators[person.id];
                  return (
                    <div
                      key={person.id}
                      className="rounded-[16px] bg-white dark:bg-[#1C1C1C] border border-black/[0.06] dark:border-white/[0.06] px-3 py-2 flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setFindPeopleOpen(false);
                          navigateContext({ type: "creator", id: person.id });
                        }}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                      >
                        <AuthorAvatar src={person.avatar} name={person.name} className="w-11 h-11" />
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[#141213] dark:text-[#F5F3F2] truncate">
                            {person.name}
                          </p>
                          {person.handle ? (
                            <p className="text-[12px] text-[#66666B] dark:text-[#8E8E93] truncate">
                              @{person.handle}
                            </p>
                          ) : null}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFollowCreator(person.id)}
                        className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold cursor-pointer ${
                          following
                            ? "bg-[#FAF7F7] dark:bg-[#262628] border border-black/[0.08] dark:border-white/[0.08] text-[#141213] dark:text-[#F5F3F2]"
                            : "bg-[#8B1E2B] text-white"
                        }`}
                      >
                        {following ? "Following" : "Follow"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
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
      <div className="min-h-[calc(100vh-88px)] flex items-center justify-center px-6 pt-12 pb-[calc(156px+env(safe-area-inset-bottom,0px))] lg:pb-12 bg-[#FAF7F7] dark:bg-[#121212]">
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
