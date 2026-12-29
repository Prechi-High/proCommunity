import type { ReactNode } from "react";
import {
  Calendar,
  ChevronRight,
  Circle,
  Droplets,
  Layers,
  Package,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import {
  INLINE_TAG_THUMB_PX,
  TAG_THUMB_PX,
  feedSkinMetaLabel,
  journeyWeekLabel,
  parseComposeBody,
  productHandle,
  routineCardSummary,
  sharedSkinChip,
  tagDisplayLabel,
  usedDurationChip,
  type TagType,
} from "@/services/communityPostRules";
import type { CommunityPostRecord, ResolvedTag } from "@/services/communityPostService";

const ACCENT = "text-[#7D1A24] dark:text-[#C4949B]";
const INLINE_ACCENT = "text-[#7D1A24] dark:text-[#C4949B]";
const MUTED = "text-[#8E8E93]";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] focus-visible:ring-offset-2";
const FRAME = "border-[#7D1A24] dark:border-[#C4949B]";

function TypeIcon({ type, size = 15 }: { type: TagType | "unavailable"; size?: number }) {
  if (type === "product") return <Package size={size} strokeWidth={1.75} />;
  if (type === "routine") return <Layers size={size} strokeWidth={1.75} />;
  if (type === "journey") return <TrendingUp size={size} strokeWidth={1.75} />;
  if (type === "circle") return <Circle size={size} strokeWidth={1.75} />;
  if (type === "user") return <UserRound size={size} strokeWidth={1.75} />;
  if (type === "skin_type") return <Droplets size={size} strokeWidth={1.75} />;
  return <Package size={size} strokeWidth={1.75} />;
}

function itemName(tag: ResolvedTag) {
  if (tag.available === false) return "Unavailable";
  return tag.name || tag.label || tagDisplayLabel(tag);
}

function tagAccessibleLabel(tag: ResolvedTag) {
  if (tag.available === false) return "Unavailable";
  const name = itemName(tag);
  if (tag.type === "product") {
    const handle = (tag.handle || tagDisplayLabel(tag)).replace(/^@/, "");
    return `Product: ${name}, handle ${handle}`;
  }
  if (tag.type === "routine") return `Routine: ${name}`;
  if (tag.type === "journey") return `Journey: ${name}`;
  if (tag.type === "circle") return `Circle: ${name}`;
  if (tag.type === "user") return `User: ${name}, handle ${(tag.handle || tag.label || "").replace(/^@/, "")}`;
  if (tag.type === "skin_type") return sharedSkinChip(tag.name || tag.subtitle);
  return name;
}

function TagThumbBracket({ size, children }: { size: number; children: ReactNode }) {
  const cornerLen = size <= INLINE_TAG_THUMB_PX ? "w-[4px] h-[4px]" : "w-[5px] h-[5px]";
  const corner = `absolute ${cornerLen} ${FRAME} pointer-events-none`;
  return (
    <span
      className="relative inline-flex items-center justify-center shrink-0 align-middle"
      style={{ width: size + 2, height: size + 2 }}
      data-tag-bracket="true"
    >
      <span className={`${corner} top-0 left-0 border-t-[1.25px] border-l-[1.25px]`} aria-hidden="true" />
      <span className={`${corner} top-0 right-0 border-t-[1.25px] border-r-[1.25px]`} aria-hidden="true" />
      <span className={`${corner} bottom-0 left-0 border-b-[1.25px] border-l-[1.25px]`} aria-hidden="true" />
      <span className={`${corner} bottom-0 right-0 border-b-[1.25px] border-r-[1.25px]`} aria-hidden="true" />
      {children}
    </span>
  );
}

export function TagThumb({
  tag,
  size = TAG_THUMB_PX,
  bracket = false,
}: {
  tag: Pick<ResolvedTag, "type" | "available" | "thumbnailUrl" | "label" | "name">;
  size?: number;
  bracket?: boolean;
}) {
  const unavailable = tag.available === false;
  const showImage = !unavailable && !!tag.thumbnailUrl;
  const alt = unavailable ? "Unavailable" : tag.name || tag.label || "Attachment";
  const isSmall = size <= INLINE_TAG_THUMB_PX;
  const radius = isSmall ? "rounded-[3px]" : "rounded-[8px]";
  const imgFit = tag.type === "product" ? "w-full h-full object-contain p-[1px]" : "w-full h-full object-cover";
  const bg = showImage
    ? tag.type === "product"
      ? "bg-white border border-black/[0.06] dark:border-white/[0.08]"
      : "bg-[#FAF7F7] dark:bg-[#1C1C1C]"
    : "bg-[#8B1E2B]/[0.08] dark:bg-[#C4949B]/[0.14]";

  const thumb = (
    <span
      className={`inline-flex items-center justify-center overflow-hidden ${radius} ${bg} text-[#7D1A24] dark:text-[#C4949B] shrink-0`}
      style={{ width: size, height: size }}
      data-tag-thumb={unavailable ? "unavailable" : showImage ? "image" : "placeholder"}
    >
      {showImage ? (
        <SafeImage src={tag.thumbnailUrl!} alt={alt} className={imgFit} />
      ) : (
        <span role="img" aria-label={alt} className="inline-flex items-center justify-center">
          <TypeIcon type={unavailable ? "unavailable" : tag.type} size={Math.max(10, Math.round(size * 0.56))} />
        </span>
      )}
    </span>
  );
  return bracket ? <TagThumbBracket size={size}>{thumb}</TagThumbBracket> : thumb;
}

function inlineTagLabel(tag: ResolvedTag): string {
  if (tag.available === false) return "Unavailable";
  if (tag.type === "routine") return "@myroutines";
  if (tag.type === "journey") return "@myjourneys";
  if (tag.type === "product") {
    const handle = tag.handle ? (tag.handle.startsWith("@") ? tag.handle : `@${tag.handle}`) : productHandle(tag.name || "");
    return handle;
  }
  return tag.label || tagDisplayLabel(tag);
}

function productChipTitle(tag: ResolvedTag): string {
  if (tag.available === false) return "Unavailable";
  return tag.name || "Product";
}

function productChipHandle(tag: ResolvedTag): string {
  if (tag.available === false) return "";
  const handle = tag.handle ? (tag.handle.startsWith("@") ? tag.handle : `@${tag.handle}`) : productHandle(tag.name || "");
  return handle;
}

export function InlineTag({
  tag,
  onClick,
  interactive,
}: {
  tag: ResolvedTag;
  onClick?: () => void;
  interactive?: boolean;
}) {
  const label = inlineTagLabel(tag);
  const content = (
    <>
      <TagThumb tag={tag} size={INLINE_TAG_THUMB_PX} bracket />
      <span className={`font-semibold ${INLINE_ACCENT} leading-[1.2]`}>{label}</span>
    </>
  );
  if (interactive && onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={tagAccessibleLabel(tag)}
        title={itemName(tag)}
        className={`inline-flex items-center gap-1 align-middle mx-0.5 py-0.5 rounded-[4px] hover:bg-[#8B1E2B]/[0.06] dark:hover:bg-[#C4949B]/[0.1] cursor-pointer whitespace-nowrap transition-colors ${FOCUS}`}
      >
        {content}
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 align-middle mx-0.5 whitespace-nowrap">
      {content}
    </span>
  );
}

export function LinkedText({ value }: { value: string }) {
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  const parts: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(value))) {
    if (match.index > cursor) parts.push(value.slice(cursor, match.index));
    let safeHref: string | null = null;
    try {
      const parsed = new URL(match[2]);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") safeHref = parsed.href;
    } catch {
      safeHref = null;
    }
    parts.push(
      safeHref
        ? <a key={`link-${match.index}`} href={safeHref} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{match[1]}</a>
        : match[0],
    );
    cursor = pattern.lastIndex;
  }
  if (cursor < value.length) parts.push(value.slice(cursor));
  return <>{parts}</>;
}

export function PostBodyText({
  body,
  tags,
  interactive,
  onTagClick,
  clampLines,
}: {
  body: string;
  tags: ResolvedTag[];
  interactive?: boolean;
  onTagClick?: (tag: ResolvedTag) => void;
  clampLines?: boolean;
}) {
  const segments = parseComposeBody(body);
  const hasTokens = segments.some((segment) => segment.kind === "tag");
  const clampClass = clampLines ? "line-clamp-4" : "";

  return (
    <div
      className={`text-[15px] font-normal leading-[1.5] text-[#7D1A24] dark:text-[#FFFFFF] whitespace-pre-wrap break-words ${clampClass}`}
    >
      {hasTokens
        ? segments.map((segment, index) => {
            if (segment.kind === "text") return <span key={`t-${index}`}><LinkedText value={segment.value} /></span>;
            return null;
          })
        : <LinkedText value={body} />}
    </div>
  );
}

function ChipButton({
  tag,
  interactive,
  onTagClick,
  label,
  subtitle,
}: {
  tag: ResolvedTag;
  interactive?: boolean;
  onTagClick?: (tag: ResolvedTag) => void;
  label: string;
  subtitle?: string | null;
}) {
  return (
    <button
      type="button"
      disabled={!interactive}
      aria-label={tagAccessibleLabel(tag)}
      title={itemName(tag)}
      onClick={() => interactive && onTagClick?.(tag)}
      className={`min-h-[44px] max-w-full px-2.5 pr-3 rounded-[14px] border border-black/[0.07] dark:border-white/[0.08] bg-[#FAF7F7] dark:bg-[#1C1C1C] inline-flex items-center gap-2.5 text-left w-auto transition-colors ${
        interactive ? "cursor-pointer hover:bg-[#FAF7F7] dark:hover:bg-[#2C2C2E]" : "cursor-default"
      } ${FOCUS}`}
    >
      <TagThumb tag={tag} size={30} />
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold text-[#7D1A24] dark:text-[#FFFFFF] leading-tight">
          {label}
        </span>
        {subtitle ? (
          <span className={`block truncate text-[12px] leading-tight mt-0.5 ${MUTED}`}>
            {subtitle}
          </span>
        ) : null}
      </span>
      <ChevronRight size={14} strokeWidth={2} className={`${MUTED} shrink-0 ml-0.5`} aria-hidden="true" />
    </button>
  );
}

function AttachmentCard({
  tag,
  interactive,
  onTagClick,
  title,
  subtitle,
  children,
}: {
  tag: ResolvedTag;
  interactive?: boolean;
  onTagClick?: (tag: ResolvedTag) => void;
  title: string;
  subtitle: string;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={!interactive}
      aria-label={tagAccessibleLabel(tag)}
      title={itemName(tag)}
      onClick={() => interactive && onTagClick?.(tag)}
      className={`w-full min-h-[48px] p-3 rounded-[14px] border border-black/[0.07] dark:border-white/[0.08] bg-[#FAF7F7] dark:bg-[#1C1C1C] text-left transition-colors ${
        interactive ? "cursor-pointer hover:bg-[#FAF7F7] dark:hover:bg-[#2C2C2E]" : "cursor-default"
      } ${FOCUS}`}
    >
      <span className="flex items-center gap-2.5">
        <TagThumb tag={tag} size={32} />
        <span className="flex-1 min-w-0">
          <span className={`block text-[13px] font-semibold truncate ${ACCENT}`}>{title}</span>
          <span className={`block text-[12px] truncate ${MUTED}`}>{subtitle}</span>
        </span>
        <ChevronRight size={15} strokeWidth={2} className={`${MUTED} shrink-0`} aria-hidden="true" />
      </span>
      {children}
    </button>
  );
}

export function PostTagStack({
  tags,
  interactive,
  onTagClick,
}: {
  tags: ResolvedTag[];
  interactive?: boolean;
  onTagClick?: (tag: ResolvedTag) => void;
}) {
  if (!tags.length) return null;
  const chips = tags.filter((tag) => tag.type === "product" || tag.type === "skin_type" || tag.available === false);
  const cards = tags.filter((tag) => tag.available !== false && tag.type !== "product" && tag.type !== "skin_type");
  const durations = tags.filter((tag) => tag.usageDuration);

  return (
    <div className="mt-3 flex flex-col gap-2" data-post-attachments="true">
      {chips.length ? (
        <div className="flex flex-wrap gap-2">
          {chips.map((tag) => {
            const unavailable = tag.available === false;
            const label = unavailable
              ? "Unavailable"
              : tag.type === "skin_type"
                ? sharedSkinChip(tag.name || tag.subtitle)
                : tag.type === "product"
                  ? productChipTitle(tag)
                  : tag.name || tagDisplayLabel(tag);
            const subtitle =
              tag.type === "product" && !unavailable ? productChipHandle(tag) : null;
            return (
              <ChipButton
                key={`${tag.type}-${tag.targetId}`}
                tag={tag}
                interactive={interactive}
                onTagClick={onTagClick}
                label={label}
                subtitle={subtitle}
              />
            );
          })}
          {durations.map((tag) => (
            <span
              key={`dur-${tag.targetId}`}
              className={`min-h-[44px] px-3 rounded-full bg-[#FAF7F7] dark:bg-[#1C1C1C] inline-flex items-center text-[13px] font-bold ${ACCENT}`}
            >
              {usedDurationChip(tag.usageDuration)}
            </span>
          ))}
        </div>
      ) : durations.length ? (
        <div className="flex flex-wrap gap-2">
          {durations.map((tag) => (
            <span
              key={`dur-${tag.targetId}`}
              className={`min-h-[44px] px-3 rounded-full bg-[#FAF7F7] dark:bg-[#1C1C1C] inline-flex items-center text-[13px] font-bold ${ACCENT}`}
            >
              {usedDurationChip(tag.usageDuration)}
            </span>
          ))}
        </div>
      ) : null}

      {cards.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {cards.map((tag) => {
            const title =
              tag.type === "routine"
                ? "@myroutines"
                : tag.type === "journey"
                  ? "@myjourneys"
                  : tag.label || tagDisplayLabel(tag);
            const subtitle =
              tag.type === "routine"
                ? tag.subtitle || routineCardSummary(tag.stepCount || 0, tag.periods || [])
                : tag.type === "journey"
                  ? tag.subtitle || journeyWeekLabel(tag.weekCurrent || 1, tag.weekTotal)
                  : tag.subtitle || tag.name || "";
            return (
              <AttachmentCard
                key={`${tag.type}-${tag.targetId}`}
                tag={tag}
                interactive={interactive}
                onTagClick={onTagClick}
                title={title}
                subtitle={subtitle}
              >
                {tag.type === "routine" && tag.productThumbs && tag.productThumbs.length > 0 ? (
                  <span className="mt-2 flex items-center gap-1.5">
                    {tag.productThumbs.slice(0, 6).map((src, index) => (
                      <SafeImage
                        key={`${src}-${index}`}
                        src={src}
                        alt={`${tag.name || "Routine"} product ${index + 1}`}
                        className="w-8 h-8 rounded-[6px] object-cover"
                      />
                    ))}
                  </span>
                ) : null}
                {tag.type === "journey" && (tag.weekTotal || 0) > 0 ? (
                  <span className="mt-2 flex items-center justify-between px-1">
                    {Array.from({ length: tag.weekTotal || 0 }, (_, index) => (
                      <span
                        key={index}
                        className={`w-6 h-6 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${
                          index < (tag.weekCurrent || 1)
                            ? "bg-[#690719] text-white"
                            : "border border-[#8E8E93]/[0.16] text-[#5C5658]"
                        }`}
                      >
                        {index + 1}
                      </span>
                    ))}
                  </span>
                ) : null}
              </AttachmentCard>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function PostFeedMetaChips({
  post,
  interactive,
  onTagClick,
}: {
  post: CommunityPostRecord;
  interactive?: boolean;
  onTagClick?: (tag: ResolvedTag) => void;
}) {
  const skinTag = post.tags.find((tag) => tag.type === "skin_type" && tag.available !== false);
  const skinLabel =
    skinTag != null
      ? feedSkinMetaLabel(post.type, skinTag.name || skinTag.subtitle)
      : post.shareSkinType && post.skinTypeSnapshot
        ? feedSkinMetaLabel(post.type, post.skinTypeSnapshot)
        : null;
  const durationTag = post.tags.find((tag) => tag.usageDuration);
  const durationLabel = usedDurationChip(durationTag?.usageDuration ?? null);
  if (!skinLabel && !durationLabel) return null;

  return (
    <div className="flex flex-wrap gap-2" onClick={(event) => event.stopPropagation()}>
      {skinLabel ? (
        skinTag && interactive && onTagClick ? (
          <button
            type="button"
            onClick={() => onTagClick(skinTag)}
            aria-label={tagAccessibleLabel(skinTag)}
            className={`min-h-[36px] px-3 rounded-full border border-[#8E8E93]/[0.16] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#111111] dark:text-[#F5F3F2] ${FOCUS}`}
          >
            <Droplets size={14} className="text-[#8B1E2B] dark:text-[#C4949B] shrink-0" aria-hidden="true" />
            {skinLabel}
          </button>
        ) : (
          <span className="min-h-[36px] px-3 rounded-full border border-[#8E8E93]/[0.16] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
            <Droplets size={14} className="text-[#8B1E2B] dark:text-[#C4949B] shrink-0" aria-hidden="true" />
            {skinLabel}
          </span>
        )
      ) : null}
      {durationLabel ? (
        <span className="min-h-[36px] px-3 rounded-full bg-[#FAF7F7] dark:bg-[#1C1C1C] inline-flex items-center text-[12px] font-bold text-[#8B1E2B] dark:text-[#C4949B]">
          {durationLabel}
        </span>
      ) : null}
    </div>
  );
}

export function CountRow({
  answers,
  likes,
  shares,
  onLike,
  onShare,
}: {
  answers?: number | null;
  likes: number;
  shares: number;
  onLike?: () => void;
  onShare?: () => void;
}) {
  return (
    <div className="flex items-center justify-between w-full text-[#8B1E2B] dark:text-[#C4949B]" data-count-row="icons">
      {answers == null ? (
        <span className="min-h-[44px] min-w-[44px]" aria-hidden="true" />
      ) : (
        <span className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] text-[13px] font-semibold tabular-nums">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          <span className="sr-only">Answers</span>
          {answers}
        </span>
      )}
      <button
        type="button"
        aria-label={`Like, ${likes}`}
        onClick={onLike}
        disabled={!onLike}
        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] text-[13px] font-semibold tabular-nums ${FOCUS}`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>
        {likes}
      </button>
      <button
        type="button"
        aria-label={`Share, ${shares}`}
        onClick={onShare}
        disabled={!onShare}
        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] text-[13px] font-semibold tabular-nums ${FOCUS}`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>
        {shares}
      </button>
    </div>
  );
}

export function PostAttachmentSkeleton() {
  return (
    <div className="mt-3 flex flex-col gap-2" aria-hidden="true">
      <div className="h-11 w-48 rounded-full bg-[#FAF7F7] dark:bg-[#2A1E22] animate-pulse" />
      <div className="h-[68px] rounded-[16px] bg-[#FAF7F7] dark:bg-[#2A1E22] animate-pulse" />
    </div>
  );
}
