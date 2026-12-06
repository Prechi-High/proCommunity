interface NotificationGroupHeadingProps {
  title: string;
  count?: number;
}

export function NotificationGroupHeading({
  title,
  count,
}: NotificationGroupHeadingProps) {
  return (
    <div className="px-4 sm:px-6 pt-5 pb-2 bg-[#FFFFFF] dark:bg-[#0A0607] border-b border-[#E8E7E5] dark:border-[#261C1F] flex items-center justify-between">
      <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6B6B6B] dark:text-[#A8A1A2]">
        {title}
      </h2>
      {typeof count === "number" && count > 0 ? (
        <span className="text-[11px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
          {count}
        </span>
      ) : null}
    </div>
  );
}
