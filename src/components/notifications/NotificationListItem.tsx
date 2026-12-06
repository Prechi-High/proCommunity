import { SafeImage } from "@/components/ui/Primitives";
import type { UpdateNotification } from "@/types/unmask";

interface NotificationListItemProps {
  item: UpdateNotification;
  onSelect: (item: UpdateNotification) => void;
}

export function NotificationListItem({
  item,
  onSelect,
}: NotificationListItemProps) {
  const actorLabel = item.actorName ?? item.title;
  const fallbackInitial = actorLabel.trim().charAt(0).toUpperCase() || "U";

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className={`relative w-full px-4 sm:px-6 py-4 text-left transition-colors cursor-pointer flex items-start gap-3 ${
        item.unread
          ? "bg-[#F9F8F7] hover:bg-[#F3F1EF] dark:bg-[#120C0E] dark:hover:bg-[#181013]"
          : "bg-[#FFFFFF] hover:bg-[#F9F8F7] dark:bg-[#0A0607] dark:hover:bg-[#120C0E]"
      }`}
    >
      {/* Subtle left accent for unread items only */}
      {item.unread ? (
        <span
          aria-hidden="true"
          className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#B31D38] dark:bg-[#D1687A]"
        />
      ) : null}

      {/* Small brand-red unread indicator dot (unread items only) */}
      {item.unread ? (
        <span
          aria-label="Unread"
          className="mt-4 w-2 h-2 rounded-full bg-[#B31D38] dark:bg-[#E04B63] shrink-0"
        />
      ) : null}

      {/* Actor Avatar */}
      {item.actorAvatar ? (
        <SafeImage
          src={item.actorAvatar}
          alt={actorLabel}
          className="w-10 h-10 rounded-full object-cover shrink-0 border border-[#E8E7E5] dark:border-[#261C1F]"
        />
      ) : (
        <div
          aria-hidden="true"
          className="w-10 h-10 rounded-full shrink-0 bg-[#F4E6E8] dark:bg-[#231519] text-[#690719] dark:text-[#D1687A] border border-[#E8E7E5] dark:border-[#261C1F] flex items-center justify-center text-[14px] font-semibold"
        >
          {fallbackInitial}
        </div>
      )}

      {/* Full Message + Right-Aligned Timestamp */}
      <div className="flex-1 min-w-0 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2] leading-snug break-words">
            {item.title}
          </p>
          {item.detail ? (
            <p className="text-[13.5px] text-[#6B6B6B] dark:text-[#A8A1A2] leading-snug break-words">
              {item.detail}
            </p>
          ) : null}
        </div>

        <span className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0 tabular-nums pt-0.5">
          {item.timeAgo}
        </span>
      </div>
    </button>
  );
}
