import { useEffect, useRef, useState, type ReactNode } from "react";
import { loadableProductImage } from "@/services/productImageUrl";
import {
  BadgeCheck,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Globe2,
  Search,
  Flag,
  Heart,
  Layers,
  MessageCircle,
  MoreHorizontal,
  Package,
  Play,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  X,
} from "lucide-react";
import { useModerationStore } from "@/store/useModerationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { requestBrandedShare } from "@/lib/brandedShare";
import { hashtagLabel } from "@/lib/tagLabel";
import { navigateToJourney } from "@/lib/circleJourneyNavigation";
import type {
  BrandProfile,
  Circle,
  CommunityQuestion,
  CreatorProfile,
  JourneyMilestone,
  Product,
  ProductTag as ProductTagType,
  PulseMoment,
  Routine,
  RoutineSession,
  TrackedJourney,
} from "@/types/unmask";

export function formatCompactCount(n: number): string {
  const safe = Number.isFinite(n) && n > 0 ? n : 0;
  if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (safe >= 1000) return `${(safe / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(safe);
}

export function getMomentHashtags(moment: PulseMoment): string[] {
  if (/#\w+/.test(moment.caption)) return [];
  const tags: string[] = [];
  if (moment.id === "m-maya-reset") {
    return ["#SkinReset", "#BarrierCare"];
  }
  if (moment.momentBeat) {
    const cleanBeat = moment.momentBeat.replace(/[^a-zA-Z0-9]+/g, "");
    if (cleanBeat) tags.push(`#${cleanBeat}`);
  }
  if (moment.concern) {
    const firstConcern = moment.concern.split(",")[0]?.trim().replace(/[^a-zA-Z0-9]+/g, "");
    if (firstConcern && !tags.includes(`#${firstConcern}`)) {
      tags.push(`#${firstConcern}`);
    }
  }
  if (tags.length < 2 && moment.circleName) {
    const cleanCircle = moment.circleName.replace(/[^a-zA-Z0-9]+/g, "");
    if (cleanCircle && !tags.includes(`#${cleanCircle}`)) {
      tags.push(`#${cleanCircle}`);
    }
  }
  if (tags.length === 0) {
    tags.push("#SkincareRoutine", "#BarrierCare");
  }
  return tags.slice(0, 2);
}

export function SafeImage({
  src,
  alt,
  className = "",
  fallbackLabel,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}) {
  const [failed, setFailed] = useState(false);
  const imageSrc = loadableProductImage(src) ?? undefined;

  useEffect(() => {
    setFailed(false);
  }, [imageSrc]);

  if (!imageSrc || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#F9F8F7] dark:bg-[#1B1316] text-[#6B6B6B] dark:text-[#A8A1A2] border border-[#E8E7E5] dark:border-[#261C1F] ${className}`}
      >
        <Package size={20} strokeWidth={1.6} />
        {fallbackLabel ? (
          <span className="mt-1 px-2 text-[11px] font-medium text-center truncate max-w-full">
            {fallbackLabel}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={imageSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function authorInitials(displayName: string): string {
  return (displayName || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

/** Post header avatar: real image, or initials in a neutral circle (never the package cube). */
export function AuthorAvatar({
  src,
  name,
  className = "",
}: {
  src?: string | null;
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initials = authorInitials(name || "?");
  const imageSrc = loadableProductImage(src ?? undefined) ?? undefined;
  const sizeClass = className || "w-11 h-11";
  const base = `${sizeClass} rounded-full shrink-0 border border-black/[0.06] dark:border-white/[0.08] object-cover`;

  useEffect(() => {
    setFailed(false);
  }, [imageSrc]);

  if (imageSrc && !failed) {
    return (
      <img
        src={imageSrc}
        alt={name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${base} bg-[#F2EEEE] dark:bg-[#262628]`}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={name}
      className={`${base} inline-flex items-center justify-center bg-[#F1ECEC] dark:bg-[#2A2627] text-[#7D1A24] dark:text-[#C4949B] text-[14px] font-semibold tracking-[0.02em] select-none`}
      data-author-avatar="initials"
    >
      {initials || "?"}
    </span>
  );
}

export type UnmaskProgressItem = {
  text: string;
  source?: string;
  icon?: "search" | "web" | "package" | "sparkles";
};

export function UnmaskProgress({
  items,
  active = true,
}: {
  items: UnmaskProgressItem[];
  active?: boolean;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!active || items.length <= 1) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % items.length), 1800);
    return () => window.clearInterval(timer);
  }, [active, items.length]);

  useEffect(() => {
    if (index >= items.length) setIndex(0);
  }, [index, items.length]);

  if (!items.length) return null;
  const item = items[index];
  const Icon = item.icon === "web" ? Globe2 : item.icon === "package" ? Package : item.icon === "sparkles" ? Sparkles : Search;

  return (
    <div className="rounded-[18px] border border-[#E8DDE0] bg-white dark:bg-[#120C0E] dark:border-[#302327] px-4 py-3 shadow-[0_10px_28px_rgba(105,7,25,0.08)]">
      <div className="flex items-center gap-3 min-h-[42px]">
        <div className="relative w-10 h-10 shrink-0 rounded-[12px] bg-[#690719] text-white flex items-center justify-center overflow-hidden">
          <img src="/assets/brand/symbol-white.png" alt="" className="w-5 h-5 object-contain" />
          <span className="absolute inset-0 rounded-[12px] border border-white/20 animate-pulse" />
        </div>
        <div className="min-w-0 flex-1">
          <div key={index} className="animate-[unmaskProgressIn_500ms_ease-out]">
            <div className="flex items-center gap-1.5">
              <Icon size={13} className="text-[#690719] dark:text-[#D1687A] shrink-0" />
              <p className="text-[13px] font-semibold text-[#211417] dark:text-[#F5F3F2] truncate">{item.text}</p>
            </div>
            {item.source ? <p className="text-[10px] text-[#8A7478] dark:text-[#A8A1A2] mt-0.5">{item.source}</p> : null}
          </div>
        </div>
        <span className="flex gap-1 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#690719] animate-bounce [animation-delay:-0.25s]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#690719] animate-bounce [animation-delay:-0.12s]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#690719] animate-bounce" />
        </span>
      </div>
      <div className="mt-2 h-1 rounded-full bg-[#F1E8EA] dark:bg-[#25191C] overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-[#690719] animate-[unmaskProgressBar_2.8s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}

export function UnmaskMark({ compact = false }: { compact?: boolean }) {
  const dark = useUnmaskStore((s) => s.themeMode === "dark");
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none">
      <span className="w-7 h-7 rounded-[8px] bg-[#8B1E2B] flex items-center justify-center overflow-hidden shrink-0">
        <img
          src="/assets/brand/symbol-white.png"
          alt="Unmask mark"
          className="w-[18px] h-[18px] object-contain"
        />
      </span>
      {!compact ? (
        <span
          className={`text-[17px] font-bold tracking-[0.04em] leading-none uppercase ${
            dark ? "text-[#F5F3F2]" : "text-[#8B1E2B]"
          }`}
        >
          UNMASK
        </span>
      ) : null}
    </span>
  );
}

export function OfficialBrandIndicator({ label = "Official Brand" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#690719] dark:text-[#D1687A] whitespace-nowrap">
      <ShieldCheck size={14} strokeWidth={2} />
      <span>{label}</span>
    </span>
  );
}

export function BrandMuseBadge({
  brandName,
  roleTitle,
  compact = false,
  onClick,
}: {
  brandName: string;
  roleTitle?: string;
  compact?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer min-h-[28px] whitespace-nowrap max-w-full"
    >
      <Sparkles size={13} strokeWidth={2} className="shrink-0" />
      <span className="truncate">
        Brand Muse · {brandName}
        {!compact && roleTitle ? ` (${roleTitle})` : ""}
      </span>
    </button>
  );
}

export function VerifiedShelfIndicator() {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#690719] dark:text-[#D1687A]">
      <CheckCircle2 size={13} strokeWidth={2} />
      <span>Verified Shelf</span>
    </span>
  );
}

export function ProductTagLink({
  tag,
  onSelect,
}: {
  tag: ProductTagType;
  onSelect: (productId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSelect(tag.id);
      }}
      className="inline-flex items-center gap-2 pr-3 pl-1.5 py-1.5 min-h-[44px] rounded-[12px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] text-left hover:border-[#690719]/40 dark:hover:border-[#3A2B30] transition-colors cursor-pointer"
    >
      <SafeImage
        src={tag.thumb}
        alt={tag.name}
        className="w-6 h-6 rounded-[6px] object-cover shrink-0"
      />
      <span className="text-[12px] font-medium text-[#111111] dark:text-[#F5F3F2] truncate max-w-[180px]">
        {tag.name}
      </span>
    </button>
  );
}

export function ProductCard({
  product,
  onSelect,
  actionSlot,
}: {
  product: Product;
  onSelect: () => void;
  actionSlot?: ReactNode;
}) {
  return (
    <article
      onClick={onSelect}
      className="group rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] overflow-hidden transition-colors hover:border-[#690719]/35 dark:hover:border-[#3A2B30] cursor-pointer flex flex-col"
    >
      <div className="aspect-square w-full bg-[#F9F8F7] dark:bg-[#1B1316] overflow-hidden">
        <SafeImage
          src={product.heroImageUrl}
          alt={product.name}
          fallbackLabel={product.brand}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2]">
            {product.brand} · {product.category}
          </p>
          <h3 className="text-[16px] font-semibold leading-snug text-[#111111] dark:text-[#F5F3F2] line-clamp-2">
            {product.name}
          </h3>
        </div>
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E8E7E5] dark:border-[#261C1F]">
          <span className="text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
            {product.rating.toFixed(1)} · {formatCompactCount(product.activeUsersCount)} using
          </span>
          {actionSlot ?? (
            <ChevronRight
              size={16}
              className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0"
            />
          )}
        </div>
      </div>
    </article>
  );
}

export function MomentCard({ moment }: { moment: PulseMoment }) {
  const profile = useUnmaskStore((s) => s.profile);
  const creators = useUnmaskStore((s) => s.creators);
  const likedMoments = useUnmaskStore((s) => s.likedMoments);
  const savedMoments = useUnmaskStore((s) => s.savedMoments);
  const toggleLikeMoment = useUnmaskStore((s) => s.toggleLikeMoment);
  const toggleSaveMoment = useUnmaskStore((s) => s.toggleSaveMoment);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const openReportSheet = useModerationStore((s) => s.openReportSheet);
  const removedContentIds = useModerationStore((s) => s.removedContentIds);

  const [profilePopupOpen, setProfilePopupOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const profileAnchorRef = useRef<HTMLDivElement>(null);
  const menuAnchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profilePopupOpen && !menuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (!profileAnchorRef.current?.contains(e.target as Node)) {
        setProfilePopupOpen(false);
      }
      if (!menuAnchorRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfilePopupOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [profilePopupOpen, menuOpen]);

  if (removedContentIds[moment.id]) {
    return null;
  }

  const isOwnMoment = Boolean(moment.isYours || moment.creatorId === profile.id);
  const loved = !!likedMoments[moment.id];
  const saved = !!savedMoments[moment.id];
  const hashtags = getMomentHashtags(moment);

  const frames = [moment.media, ...(moment.slides ?? [])].filter(Boolean);
  const slides = frames.length > 1 ? frames : null;
  const activeMedia = slides ? slides[slideIdx % slides.length] : moment.media;

  const metaParts = [
    moment.timeLabel,
    moment.momentBeat,
    moment.occasion && moment.occasion !== moment.usageDuration ? moment.occasion : undefined,
    moment.skinType ? `${moment.skinType} skin` : undefined,
    moment.usageDuration && moment.usageDuration !== moment.occasion
      ? moment.usageDuration
      : undefined,
  ].filter(Boolean);

  return (
    <article className="bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] rounded-[20px]">
      {/* Header */}
      <div
        ref={profileAnchorRef}
        className="relative px-4 pt-3.5 pb-2.5 flex items-center gap-3"
      >
        <button
          type="button"
          aria-label={`View ${moment.name} profile summary`}
          aria-expanded={profilePopupOpen}
          onClick={() => setProfilePopupOpen((prev) => !prev)}
          className="w-11 h-11 rounded-full overflow-hidden shrink-0 cursor-pointer border border-[#E8E7E5] dark:border-[#261C1F]"
        >
          <SafeImage
            src={moment.face}
            alt={moment.name}
            className="w-full h-full object-cover"
          />
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              aria-expanded={profilePopupOpen}
              onClick={() => setProfilePopupOpen((prev) => !prev)}
              className="min-h-[44px] -my-2 inline-flex items-center gap-1 text-[15px] font-semibold text-[#111111] dark:text-[#F5F3F2] hover:underline cursor-pointer truncate max-w-full"
            >
              <span className="truncate">{moment.name}</span>
              {moment.verified && !moment.isOfficialBrand ? (
                <BadgeCheck
                  size={14}
                  className="text-[#690719] dark:text-[#D1687A] shrink-0"
                />
              ) : null}
            </button>
            {moment.isOfficialBrand ? <OfficialBrandIndicator /> : null}
          </div>
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
            {metaParts.join(" · ")}
          </p>
        </div>

        {moment.circleId && moment.circleName ? (
          <button
            type="button"
            onClick={() => navigateContext({ type: "circle", id: moment.circleId! })}
            className="min-h-[44px] px-2 text-[12px] font-medium text-[#690719] dark:text-[#D1687A] hover:underline whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center"
          >
            {moment.circleName}
          </button>
        ) : null}

        <div ref={menuAnchorRef} className="relative shrink-0">
          <button
            type="button"
            aria-label="Open moment options"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] cursor-pointer"
          >
            <MoreHorizontal size={17} />
          </button>

          {menuOpen ? (
            <div
              role="menu"
              aria-label="Video actions"
              className="absolute right-0 top-[calc(100%+4px)] z-30 w-44 rounded-[14px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] shadow-xl py-1.5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  navigateContext({ type: "moment", id: moment.id });
                }}
                className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] flex items-center gap-2 cursor-pointer"
              >
                <Play size={14} className="text-[#6B6B6B] dark:text-[#A8A1A2]" />
                <span>Watch video</span>
              </button>
              {!isOwnMoment ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    const matchedCreator = creators.find(
                      (c) => c.id === moment.creatorId,
                    );
                    openReportSheet({
                      targetId: moment.id,
                      targetType: "video",
                      creatorId: moment.creatorId,
                      creatorName: moment.name,
                      creatorHandle: matchedCreator?.handle
                        ? `@${matchedCreator.handle}`
                        : `@${moment.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}`,
                      creatorAvatar: moment.face,
                      contentPreview: moment.caption,
                      fullContent: moment.caption,
                      contextLabel: `${moment.circleName || "Unmask"} · Video`,
                      mediaUrl: moment.media,
                    });
                  }}
                  className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-[#B91C1C] dark:text-[#D1687A] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] flex items-center gap-2 cursor-pointer"
                >
                  <Flag size={14} />
                  <span>Report</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {profilePopupOpen ? (
          <div
            role="dialog"
            aria-label={`${moment.name} profile details`}
            className="absolute left-4 top-[calc(100%-2px)] z-30 w-[248px] rounded-[16px] bg-[#FFFFFF] dark:bg-[#140E10] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E7E5] dark:border-[#3A2B30] shadow-xl p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#690719] dark:text-[#D1687A]">
                <Users size={13} className="shrink-0" />
                <span>My Profile</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfilePopupOpen(false);
                  if (moment.brandId && moment.isOfficialBrand) {
                    navigateContext({ type: "brand", id: moment.brandId });
                  } else {
                    navigateContext({ type: "creator", id: moment.creatorId });
                  }
                }}
                className="min-h-[44px] -my-2 px-2 text-[11.5px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>Open</span>
                <ChevronRight size={12} />
              </button>
            </div>
            <div className="space-y-1.5 text-[12px] text-[#4A4445] dark:text-[#CFC8C9]">
              <div className="flex items-start gap-2">
                <Droplet size={12} className="shrink-0 mt-0.5 text-[#690719] dark:text-[#D1687A]" />
                <span>Skin Type: {moment.skinType || "Combination"}</span>
              </div>
              <div className="flex items-start gap-2">
                <Target size={12} className="shrink-0 mt-0.5 text-[#690719] dark:text-[#D1687A]" />
                <span>Skin Concerns: {moment.concern || "Texture, Dullness"}</span>
              </div>
              <div className="flex items-start gap-2">
                <Layers size={12} className="shrink-0 mt-0.5 text-[#690719] dark:text-[#D1687A]" />
                <span>Routine: {moment.routineTitle || moment.momentBeat || "Daily Routine"}</span>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Media 4:5 Editorial Crop */}
      <div className="relative bg-[#F9F8F7] dark:bg-[#1B1316]">
        <button
          type="button"
          onClick={() => navigateContext({ type: "moment", id: moment.id })}
          className="block w-full text-left cursor-pointer"
        >
          <div className="relative aspect-[4/5] max-h-[480px] w-full overflow-hidden">
            <SafeImage
              src={activeMedia}
              alt={moment.caption}
              className="w-full h-full object-cover"
            />
          </div>
        </button>

        {slides ? (
          <>
            <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-black/55 text-white text-[11px] font-semibold tabular-nums pointer-events-none">
              {(slideIdx % slides.length) + 1} / {slides.length}
            </span>
            <button
              type="button"
              aria-label="Previous slide"
              onClick={(e) => {
                e.stopPropagation();
                setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length);
              }}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={(e) => {
                e.stopPropagation();
                setSlideIdx((prev) => (prev + 1) % slides.length);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
            <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-1.5 pointer-events-none">
              {slides.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === slideIdx % slides.length
                      ? "w-4 bg-white"
                      : "w-1.5 bg-white/50"
                  }`}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>

      {/* Body & Attached Social Objects */}
      <div className="p-4 space-y-3">
        <p
          onClick={() => navigateContext({ type: "moment", id: moment.id })}
          className="text-[15px] leading-[1.55] text-[#111111] dark:text-[#F5F3F2] cursor-pointer"
        >
          {moment.caption}
          {hashtags.length > 0 ? (
            <span className="text-[#690719] dark:text-[#D1687A] font-medium">
              {" "}
              {hashtags.join(" ")}
            </span>
          ) : null}
        </p>

        {/* Attached Products / Journey / Routine */}
        {(moment.productTags?.length || moment.product || moment.journeyId || moment.routineId) ? (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {moment.productTags?.length ? (
              moment.productTags.map((tag) => (
                <ProductTagLink
                  key={tag.id}
                  tag={tag}
                  onSelect={(pid) => navigateContext({ type: "product", id: pid })}
                />
              ))
            ) : moment.product && moment.productId ? (
              <button
                type="button"
                onClick={() => navigateContext({ type: "product", id: moment.productId! })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-[10px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[12px] font-medium text-[#111111] dark:text-[#F5F3F2] cursor-pointer hover:border-[#690719]/40"
              >
                <Package size={13} className="text-[#690719] dark:text-[#D1687A]" />
                <span>{moment.product}</span>
              </button>
            ) : null}

            {moment.journeyId ? (
              <button
                type="button"
                onClick={() => void navigateToJourney(moment.journeyId!, navigateContext)}
                className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[44px] rounded-[10px] border border-[#E8E7E5] dark:border-[#261C1F] text-[12px] font-medium text-[#690719] dark:text-[#D1687A] cursor-pointer hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316]"
              >
                <span>View Journey evidence</span>
                <ChevronRight size={13} />
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Action Row */}
        <div className="flex items-center justify-between pt-2 border-t border-[#E8E7E5] dark:border-[#261C1F]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleLikeMoment(moment.id)}
              aria-label="Like moment"
              className="min-h-[44px] px-2.5 -ml-2 rounded-[10px] inline-flex items-center gap-1.5 text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] transition-colors cursor-pointer tabular-nums"
            >
              <Heart
                size={18}
                className={
                  loved
                    ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                    : "text-[#6B6B6B] dark:text-[#A8A1A2]"
                }
              />
              <span>{formatCompactCount(moment.likes)}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateContext({ type: "moment", id: moment.id })}
              aria-label="Comments"
              className="min-h-[44px] px-2.5 rounded-[10px] inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] transition-colors cursor-pointer tabular-nums"
            >
              <MessageCircle size={18} />
              <span>{moment.comments}</span>
            </button>

            <button
              type="button"
              onClick={() => requestBrandedShare({
                title: `${moment.name} on Unmask`,
                text: moment.caption,
                url: `${window.location.origin}/moment/${moment.id}`,
                media: [
                  { url: moment.media, type: moment.mediaType },
                  ...(moment.slides ?? []).map((slide) => ({ url: slide, type: "image" as const })),
                ].filter((item) => item.url),
              })}
              aria-label="Share moment"
              className="min-h-[44px] min-w-[44px] rounded-[10px] inline-flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] transition-colors cursor-pointer"
            >
              <Share2 size={17} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => toggleSaveMoment(moment.id)}
            aria-label={saved ? "Unsave moment" : "Save moment"}
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-[10px] inline-flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] transition-colors cursor-pointer"
          >
            <Bookmark
              size={18}
              className={
                saved
                  ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                  : ""
              }
            />
          </button>
        </div>
      </div>
    </article>
  );
}

export function QuestionCard({ question }: { question: CommunityQuestion }) {
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const topAnswer = question.answers[0];

  const metaParts = [
    question.author,
    question.createdAt,
    question.skinType ? `${question.skinType} skin` : undefined,
    question.context,
  ].filter(Boolean);

  return (
    <article
      onClick={() => navigateContext({ type: "question", id: question.id })}
      className="bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] rounded-[20px] p-4 sm:p-5 space-y-3.5 cursor-pointer transition-colors hover:border-[#690719]/35 dark:hover:border-[#3A2B30]"
    >
      <div className="flex items-start gap-3">
        {question.productImage ? (
          <SafeImage
            src={question.productImage}
            alt={question.productName || question.title}
            className="w-16 h-16 rounded-[12px] object-cover shrink-0 bg-[#F9F8F7] dark:bg-[#1B1316]"
          />
        ) : null}
        <div className="flex-1 min-w-0 space-y-1">
          <p className="text-[12px] font-medium text-[#690719] dark:text-[#D1687A]">
            {hashtagLabel("Question")}{question.productName ? ` · ${question.productName}` : ""}
          </p>
          <h3 className="text-[17px] font-semibold leading-snug text-[#111111] dark:text-[#F5F3F2]">
            {question.title}
          </h3>
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
            {metaParts.join(" · ")}
          </p>
        </div>
      </div>

      {topAnswer ? (
        <div className="rounded-[14px] bg-[#F9F8F7] dark:bg-[#1B1316] p-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
              {topAnswer.author}
              {topAnswer.duration ? ` · Used ${topAnswer.duration}` : ""}
            </span>
            {topAnswer.isBrand ? <OfficialBrandIndicator /> : null}
          </div>
          <p className="text-[14px] leading-relaxed text-[#111111]/85 dark:text-[#F5F3F2]/85 line-clamp-2">
            {topAnswer.body}
          </p>
          {topAnswer.attachedJourneyId ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void navigateToJourney(topAnswer.attachedJourneyId!, navigateContext);
              }}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer pt-0.5"
            >
              <span>Inspect Journey: {topAnswer.attachedJourneyTitle || "Timeline"}</span>
              <ChevronRight size={13} />
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center justify-between pt-1 text-[13px] font-medium">
        <span className="text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-1.5">
          <MessageCircle size={15} />
          <span className="tabular-nums">{question.answers.length} answers</span>
        </span>
        <span className="text-[#6B6B6B] dark:text-[#A8A1A2] inline-flex items-center gap-1">
          <span>Read & answer</span>
          <ChevronRight size={14} />
        </span>
      </div>
    </article>
  );
}

export function RoutineCard({
  routine,
  onSelect,
}: {
  routine: Routine;
  onSelect?: () => void;
}) {
  const completed = routine.steps.filter((s) => s.completedToday).length;
  return (
    <article
      onClick={onSelect}
      className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 space-y-3 cursor-pointer hover:border-[#690719]/35 dark:hover:border-[#3A2B30] transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[12px] font-medium text-[#690719] dark:text-[#D1687A] tabular-nums">
            {routine.timeOfDay} Routine · Day {routine.dayCount} · {routine.steps.length} steps
          </p>
          <h3 className="text-[17px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
            {routine.title}
          </h3>
          <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">{routine.subtitle}</p>
        </div>
        <span className="text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums shrink-0">
          {completed}/{routine.steps.length} today
        </span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {routine.steps.map((step) => (
          <div
            key={step.id}
            className="flex items-center gap-2 pr-2.5 pl-1.5 py-1 rounded-[10px] bg-[#F9F8F7] dark:bg-[#1B1316] shrink-0"
          >
            <SafeImage
              src={step.image}
              alt={step.productName}
              className="w-7 h-7 rounded-[6px] object-cover"
            />
            <span className="text-[12px] text-[#111111] dark:text-[#F5F3F2] truncate max-w-[130px]">
              {step.order}. {step.productName}
            </span>
          </div>
        ))}
      </div>
    </article>
  );
}

export function JourneyTimeline({ milestones }: { milestones: JourneyMilestone[] }) {
  return (
    <div className="space-y-3">
      {milestones.map((m, idx) => (
        <div
          key={m.id}
          className="flex items-start gap-3.5 pb-3 border-b last:border-b-0 border-[#E8E7E5] dark:border-[#261C1F]"
        >
          <div className="w-7 h-7 rounded-full bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] flex items-center justify-center text-[11px] font-semibold text-[#690719] dark:text-[#D1687A] shrink-0 tabular-nums mt-0.5">
            {idx + 1}
          </div>
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="font-semibold text-[#111111] dark:text-[#F5F3F2]">
                {m.label} · {m.status}
              </span>
              <span className="text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
                {m.date}
              </span>
            </div>
            <p className="text-[14px] leading-relaxed text-[#111111]/85 dark:text-[#F5F3F2]/85">
              {m.note}
            </p>
            {m.photo ? (
              <SafeImage
                src={m.photo}
                alt={`${m.label} progress`}
                className="mt-2 w-28 h-28 rounded-[12px] object-cover border border-[#E8E7E5] dark:border-[#261C1F]"
              />
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export function JourneyCard({
  journey,
  onSelect,
}: {
  journey: TrackedJourney;
  onSelect: () => void;
}) {
  return (
    <article
      onClick={onSelect}
      className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 space-y-3 cursor-pointer hover:border-[#690719]/35 dark:hover:border-[#3A2B30] transition-colors"
    >
      <div className="flex items-center gap-3.5">
        <SafeImage
          src={journey.image}
          alt={journey.productName}
          className="w-16 h-16 rounded-[12px] object-cover shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-1">
          <p className="text-[12px] font-medium text-[#690719] dark:text-[#D1687A]">
            Journey · {journey.usageDuration} · {journey.milestones.length} entries
          </p>
          <h3 className="text-[16px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
            {journey.title}
          </h3>
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
            {journey.productName} · {journey.skinType} skin · {journey.frequency}
          </p>
        </div>
        <ChevronRight size={16} className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0" />
      </div>
      <p className="text-[14px] text-[#111111]/85 dark:text-[#F5F3F2]/85 line-clamp-2">
        {journey.note}
      </p>
    </article>
  );
}

export function CircleCard({
  circle,
  joined,
  onOpen,
  onToggleJoin,
}: {
  circle: Circle;
  joined: boolean;
  onOpen: () => void;
  onToggleJoin: () => void;
}) {
  return (
    <article
      onClick={onOpen}
      className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 space-y-3 cursor-pointer hover:border-[#690719]/35 dark:hover:border-[#3A2B30] transition-colors"
    >
      <div className="flex items-center gap-3">
        <SafeImage
          src={circle.creatorAvatar}
          alt={circle.creatorName}
          className="w-11 h-11 rounded-full object-cover shrink-0 border border-[#E8E7E5] dark:border-[#261C1F]"
        />
        <div className="flex-1 min-w-0">
          <h3 className="text-[16px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
            {circle.name}
          </h3>
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate tabular-nums">
            Hosted by {circle.creatorName} · {formatCompactCount(circle.memberCount)} members · {circle.activeNowCount} active
          </p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleJoin();
          }}
          className={`min-h-[40px] px-4 py-2 rounded-[10px] text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            joined
              ? "bg-[#F9F8F7] dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E7E5] dark:border-[#261C1F]"
              : "bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2]"
          }`}
        >
          {joined ? "Joined" : "Join Circle"}
        </button>
      </div>
      <p className="text-[14px] text-[#6B6B6B] dark:text-[#A8A1A2] leading-relaxed">
        {circle.recentActivity}
      </p>
    </article>
  );
}

export function RoutineSessionCard({
  session,
  joined,
  onJoin,
  onOpenCircle,
}: {
  session: RoutineSession;
  joined: boolean;
  onJoin: () => void;
  onOpenCircle?: () => void;
}) {
  return (
    <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <p className="text-[12px] font-medium text-[#690719] dark:text-[#D1687A]">
            {session.mode} · {session.timeWindow}
          </p>
          <h4
            onClick={onOpenCircle}
            className="text-[15px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate cursor-pointer hover:underline"
          >
            {session.title}
          </h4>
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
            {session.hostName} · {session.participantsCount} participating
          </p>
        </div>

        <button
          type="button"
          onClick={onJoin}
          className={`min-h-[40px] px-3.5 py-2 rounded-[10px] text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
            joined
              ? "bg-[#F9F8F7] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] border border-[#E8E7E5] dark:border-[#261C1F]"
              : "bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2]"
          }`}
        >
          {joined ? <Check size={14} /> : <Users size={14} />}
          <span>{joined ? "In Session" : "Join"}</span>
        </button>
      </div>
    </div>
  );
}

export function CreatorCard({
  creator,
  onSelect,
}: {
  creator: CreatorProfile;
  onSelect: () => void;
}) {
  return (
    <article
      onClick={onSelect}
      className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 flex items-center gap-3.5 cursor-pointer hover:border-[#690719]/35 dark:hover:border-[#3A2B30] transition-colors"
    >
      <SafeImage
        src={creator.avatar}
        alt={creator.name}
        className="w-14 h-14 rounded-full object-cover shrink-0 border border-[#E8E7E5] dark:border-[#261C1F]"
      />
      <div className="flex-1 min-w-0 space-y-0.5">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-[15px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
            {creator.name}
          </h3>
          <span className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
            @{creator.handle}
          </span>
        </div>
        <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2] line-clamp-1">
          {creator.headline}
        </p>
        <p className="text-[12px] text-[#690719] dark:text-[#D1687A] tabular-nums">
          {creator.skinContext} · {formatCompactCount(creator.insights.routineParticipants)} in routines
        </p>
      </div>
      <ChevronRight size={16} className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0" />
    </article>
  );
}

export function BrandCard({
  brand,
  onSelect,
}: {
  brand: BrandProfile;
  onSelect: () => void;
}) {
  return (
    <article
      onClick={onSelect}
      className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 space-y-2 cursor-pointer hover:border-[#690719]/35 dark:hover:border-[#3A2B30] transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[16px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
          {brand.name}
        </h3>
        {brand.claimed ? (
          <OfficialBrandIndicator label="Claimed Profile" />
        ) : (
          <span className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">Unclaimed</span>
        )}
      </div>
      <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2] line-clamp-2">
        {brand.tagline}
      </p>
      <p className="text-[12px] font-medium text-[#111111] dark:text-[#F5F3F2] tabular-nums">
        {brand.questionsAnsweredCount} questions answered · {brand.responseRateLabel}
      </p>
    </article>
  );
}

export function EmptyState({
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
    <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-6 text-center space-y-3">
      <div className="space-y-1 max-w-md mx-auto">
        <h3 className="text-[16px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
          {title}
        </h3>
        <p className="text-[14px] text-[#6B6B6B] dark:text-[#A8A1A2] leading-relaxed">
          {reason}
        </p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[14px] font-semibold cursor-pointer hover:opacity-95 transition-opacity"
      >
        {actionLabel}
      </button>
    </div>
  );
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  sheetClassName = "",
  contentClassName = "p-5",
  titleClassName = "",
  subtitleClassName = "",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  sheetClassName?: string;
  contentClassName?: string;
  titleClassName?: string;
  subtitleClassName?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E7E5] dark:border-[#261C1F] shadow-2xl ${sheetClassName}`}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-10 h-1 rounded-full bg-[#E8E7E5] dark:bg-[#2C2023]" />
        </div>
        <div className="px-5 pt-4 pb-3 flex items-start justify-between gap-3 border-b border-[#E8E7E5] dark:border-[#261C1F]">
          <div className="min-w-0">
            <h2 className={`text-[18px] font-semibold tracking-tight ${titleClassName}`}>{title}</h2>
            {subtitle ? (
              <p className={`text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2] mt-0.5 ${subtitleClassName}`}>
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-full flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>
        <div className={contentClassName}>{children}</div>
      </div>
    </div>
  );
}
