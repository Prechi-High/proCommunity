import {
  Calendar,
  ChevronRight,
  Circle,
  Layers,
  Package,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import {
  TAG_THUMB_PX,
  journeyWeekLabel,
  parseComposeBody,
  routineCardSummary,
  tagDisplayLabel,
  usedDurationChip,
  type TagType,
} from "@/services/communityPostRules";
import type { ResolvedTag } from "@/services/communityPostService";

const ACCENT = "text-[#690719] dark:text-[#E78796]";

function TypeIcon({ type, size = 16 }: { type: TagType | "unavailable"; size?: number }) {
  if (type === "product") return <Package size={size} />;
  if (type === "routine") return <Layers size={size} />;
  if (type === "journey") return <TrendingUp size={size} />;
  if (type === "circle") return <Circle size={size} />;
  if (type === "user") return <UserRound size={size} />;
  if (type === "skin_type") return <Calendar size={size} />;
  return <Package size={size} />;
}

export function TagThumb({
  tag,
  size = TAG_THUMB_PX,
}: {
  tag: Pick<ResolvedTag, "type" | "available" | "thumbnailUrl" | "label">;
  size?: number;
}) {
  const unavailable = tag.available === false;
  const showImage = !unavailable && !!tag.thumbnailUrl;
  return (
    <span
      className="inline-flex items-center justify-center overflow-hidden rounded-[8px] bg-[#EFEAEA] dark:bg-[#2A1E22] text-[#690719] dark:text-[#D1687A] shrink-0"
      style={{ width: size, height: size }}
      data-tag-thumb={unavailable ? "unavailable" : showImage ? "image" : "placeholder"}
      aria-hidden="true"
    >
      {showImage ? (
        <SafeImage src={tag.thumbnailUrl!} alt="" className="w-full h-full object-cover" />
      ) : (
        <TypeIcon type={unavailable ? "unavailable" : tag.type} size={Math.max(14, Math.round(size * 0.5))} />
      )}
    </span>
  );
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
  const label = tag.available === false ? "Unavailable" : tag.label || tagDisplayLabel(tag);
  const content = (
    <>
      <TagThumb tag={tag} />
      <span className={`font-bold ${ACCENT}`}>{label}</span>
    </>
  );
  if (interactive && onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-1 align-middle mx-0.5 min-h-[44px] cursor-pointer"
      >
        {content}
      </button>
    );
  }
  return <span className="inline-flex items-center gap-1 align-middle mx-0.5 min-h-[44px]">{content}</span>;
}

export function PostBodyText({
  body,
  tags,
  interactive,
  onTagClick,
}: {
  body: string;
  tags: ResolvedTag[];
  interactive?: boolean;
  onTagClick?: (tag: ResolvedTag) => void;
}) {
  const segments = parseComposeBody(body);
  const hasTokens = segments.some((segment) => segment.kind === "tag");
  return (
    <div className="text-[16px] leading-relaxed text-[#111111] dark:text-[#F5F3F2] whitespace-pre-wrap">
      {hasTokens
        ? segments.map((segment, index) => {
            if (segment.kind === "text") return <span key={`t-${index}`}>{segment.value}</span>;
            const tag = tags[segment.index];
            if (!tag) return null;
            return (
              <InlineTag
                key={`g-${index}`}
                tag={tag}
                interactive={interactive}
                onClick={onTagClick ? () => onTagClick(tag) : undefined}
              />
            );
          })
        : body}
      {!hasTokens
        ? tags
            .filter((tag) => tag.type !== "skin_type")
            .map((tag) => (
              <InlineTag
                key={`${tag.type}-${tag.targetId}`}
                tag={tag}
                interactive={interactive}
                onClick={onTagClick ? () => onTagClick(tag) : undefined}
              />
            ))
        : null}
    </div>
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
  return (
    <div className="space-y-2">
      {tags.map((tag) => {
        const unavailable = tag.available === false;
        const label = unavailable ? "Unavailable" : tag.label || tagDisplayLabel(tag);
        if (tag.type === "skin_type" || (tag.type === "product" && tag.usageDuration)) {
          if (tag.type === "skin_type") {
            return (
              <button
                key={`skin-${tag.targetId}`}
                type="button"
                disabled={!interactive}
                onClick={() => interactive && onTagClick?.(tag)}
                className="min-h-[44px] px-3.5 rounded-full bg-[#F8EFF1] dark:bg-[#231418] border border-[#F0DFE2] dark:border-[#361C23] inline-flex items-center gap-2 text-[13px] font-bold text-[#690719] dark:text-[#E78796]"
              >
                <TagThumb tag={tag} />
                <span>@skintype</span>
              </button>
            );
          }
        }
        if (tag.type === "product") {
          return (
            <button
              key={`product-${tag.targetId}`}
              type="button"
              disabled={!interactive}
              onClick={() => interactive && onTagClick?.(tag)}
              className="w-full min-h-[44px] px-3 py-2 rounded-[14px] border border-[#E8E7E5] dark:border-[#2C2023] bg-[#FAF8F8] dark:bg-[#161012] inline-flex items-center gap-2.5 text-left"
            >
              <TagThumb tag={tag} />
              <span className="flex-1 min-w-0">
                <span className="block text-[13.5px] font-bold truncate">{unavailable ? "Unavailable" : tag.name}</span>
                <span className={`block text-[12px] font-bold ${ACCENT}`}>{label}</span>
              </span>
              <ChevronRight size={16} className="text-[#6B6B6B] shrink-0" />
            </button>
          );
        }
        if (tag.type === "routine") {
          return (
            <button
              key={`routine-${tag.targetId}`}
              type="button"
              disabled={!interactive}
              onClick={() => interactive && onTagClick?.(tag)}
              className="w-full min-h-[44px] p-3 rounded-[16px] border border-[#E8E7E5] dark:border-[#2C2023] bg-[#FAF8F8] dark:bg-[#161012] text-left space-y-2"
            >
              <span className="flex items-center gap-2.5">
                <TagThumb tag={tag} />
                <span className="flex-1 min-w-0">
                  <span className={`block text-[13.5px] font-bold ${ACCENT}`}>{label}</span>
                  <span className="block text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                    {unavailable ? "Unavailable" : tag.subtitle || routineCardSummary(tag.stepCount || 0, tag.periods || [])}
                  </span>
                </span>
                <ChevronRight size={16} className="text-[#6B6B6B] shrink-0" />
              </span>
              {!unavailable && tag.productThumbs && tag.productThumbs.length > 0 ? (
                <span className="flex items-center gap-1.5">
                  {tag.productThumbs.slice(0, 6).map((src, index) => (
                    <SafeImage key={`${src}-${index}`} src={src} alt="" className="w-7 h-7 rounded-[8px] object-cover" />
                  ))}
                </span>
              ) : null}
            </button>
          );
        }
        if (tag.type === "journey") {
          const weeks = tag.weekTotal || 0;
          return (
            <button
              key={`journey-${tag.targetId}`}
              type="button"
              disabled={!interactive}
              onClick={() => interactive && onTagClick?.(tag)}
              className="w-full min-h-[44px] p-3 rounded-[16px] border border-[#E8E7E5] dark:border-[#2C2023] bg-[#FAF8F8] dark:bg-[#161012] text-left space-y-2"
            >
              <span className="flex items-center gap-2.5">
                <TagThumb tag={tag} />
                <span className="flex-1 min-w-0">
                  <span className={`block text-[13.5px] font-bold ${ACCENT}`}>{label}</span>
                  <span className="block text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                    {unavailable
                      ? "Unavailable"
                      : tag.subtitle || journeyWeekLabel(tag.weekCurrent || 1, tag.weekTotal)}
                  </span>
                </span>
                <ChevronRight size={16} className="text-[#6B6B6B] shrink-0" />
              </span>
              {!unavailable && weeks > 0 ? (
                <span className="flex items-center justify-between px-1">
                  {Array.from({ length: weeks }, (_, index) => (
                    <span
                      key={index}
                      className={`w-6 h-6 rounded-full text-[10px] font-bold inline-flex items-center justify-center ${
                        index < (tag.weekCurrent || 1)
                          ? "bg-[#690719] text-white"
                          : "border border-[#E8E7E5] text-[#6B6B6B]"
                      }`}
                    >
                      {index + 1}
                    </span>
                  ))}
                </span>
              ) : null}
            </button>
          );
        }
        return (
          <button
            key={`${tag.type}-${tag.targetId}`}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && onTagClick?.(tag)}
            className="w-full min-h-[44px] px-3 py-2 rounded-[16px] border border-[#E8E7E5] dark:border-[#2C2023] bg-[#FAF8F8] dark:bg-[#161012] inline-flex items-center gap-2.5 text-left"
          >
            <TagThumb tag={tag} />
            <span className="flex-1 min-w-0">
              <span className={`block text-[13.5px] font-bold ${ACCENT}`}>{label}</span>
              <span className="block text-[12px] text-[#6B6B6B] truncate">
                {unavailable ? "Unavailable" : tag.subtitle || tag.name}
              </span>
            </span>
            <ChevronRight size={16} className="text-[#6B6B6B] shrink-0" />
          </button>
        );
      })}
      {tags
        .filter((tag) => tag.usageDuration)
        .map((tag) => (
          <span
            key={`dur-${tag.targetId}`}
            className="min-h-[44px] px-3.5 rounded-full bg-[#F8EFF1] dark:bg-[#231418] border border-[#F0DFE2] inline-flex items-center text-[12.5px] font-bold text-[#690719] dark:text-[#E78796]"
          >
            {usedDurationChip(tag.usageDuration)}
          </span>
        ))}
    </div>
  );
}

export function CountRow({
  answers,
  likes,
  shares,
}: {
  answers: number;
  likes: number;
  shares: number;
}) {
  return (
    <div className="flex items-center gap-5 text-[#690719] dark:text-[#E78796]" data-count-row="icons">
      <span className="inline-flex items-center gap-1.5 min-h-[44px] text-[13px] font-semibold tabular-nums">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        {answers}
      </span>
      <span className="inline-flex items-center gap-1.5 min-h-[44px] text-[13px] font-semibold tabular-nums">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>
        {likes}
      </span>
      <span className="inline-flex items-center gap-1.5 min-h-[44px] text-[13px] font-semibold tabular-nums">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>
        {shares}
      </span>
    </div>
  );
}
