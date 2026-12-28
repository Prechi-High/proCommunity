import type { ReactNode } from "react";
import { AuthorAvatar } from "@/components/ui/Primitives";

const FRAME = "border-[var(--rose)]";

export function ProfileBracketFrame({
  size,
  children,
  className = "",
}: {
  size: number;
  children: ReactNode;
  className?: string;
}) {
  const corner = "absolute w-5 h-5 border-2 rounded-[3px] pointer-events-none";
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      data-profile-bracket="true"
    >
      <span className={`${corner} ${FRAME} top-0 left-0 border-r-0 border-b-0`} aria-hidden="true" />
      <span className={`${corner} ${FRAME} top-0 right-0 border-l-0 border-b-0`} aria-hidden="true" />
      <span className={`${corner} ${FRAME} bottom-0 left-0 border-r-0 border-t-0`} aria-hidden="true" />
      <span className={`${corner} ${FRAME} bottom-0 right-0 border-l-0 border-t-0`} aria-hidden="true" />
      {children}
    </span>
  );
}

export function ProfileHeroAvatar({
  src,
  name,
  showPlusBadge,
  onPlusClick,
}: {
  src?: string | null;
  name: string;
  showPlusBadge?: boolean;
  onPlusClick?: () => void;
}) {
  return (
    <div className="relative mx-auto mt-2 w-28 h-28">
      <ProfileBracketFrame size={112}>
        <AuthorAvatar
          src={src}
          name={name}
          className="w-24 h-24 rounded-full object-cover border border-[var(--border)] bg-[var(--rose-bg)] text-[var(--tag)] text-[32px] font-semibold"
        />
      </ProfileBracketFrame>
      {showPlusBadge ? (
        <button
          type="button"
          aria-label="Add to your profile"
          onClick={onPlusClick}
          className="absolute -right-0.5 -bottom-0.5 w-11 h-11 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
        >
          <span className="w-7 h-7 rounded-full bg-[var(--brand)] text-white ring-2 ring-[var(--bg)] flex items-center justify-center text-[14px] font-semibold">
            +
          </span>
        </button>
      ) : null}
    </div>
  );
}
