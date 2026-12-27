import type { ReactNode } from "react";
import { AuthorAvatar } from "@/components/ui/Primitives";

const FRAME = "border-[#7D1A24] dark:border-[#C4949B]";

export function ProfileBracketFrame({
  size,
  children,
  className = "",
}: {
  size: number;
  children: ReactNode;
  className?: string;
}) {
  const corner = `absolute w-[8px] h-[8px] ${FRAME}`;
  return (
    <span
      className={`relative inline-flex shrink-0 ${className}`}
      style={{ width: size, height: size }}
      data-profile-bracket="true"
    >
      <span className={`${corner} top-0 left-0 border-t border-l`} aria-hidden="true" />
      <span className={`${corner} top-0 right-0 border-t border-r`} aria-hidden="true" />
      <span className={`${corner} bottom-0 left-0 border-b border-l`} aria-hidden="true" />
      <span className={`${corner} bottom-0 right-0 border-b border-r`} aria-hidden="true" />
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
    <div className="relative mx-auto w-fit">
      <ProfileBracketFrame size={96}>
        <AuthorAvatar src={src} name={name} className="w-24 h-24" />
      </ProfileBracketFrame>
      {showPlusBadge ? (
        <button
          type="button"
          aria-label="Add to your profile"
          onClick={onPlusClick}
          className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-[#8B1E2B] text-white flex items-center justify-center border-2 border-[#FAF7F7] dark:border-[#121212] min-h-[44px] min-w-[44px]"
        >
          <span className="text-[18px] leading-none font-semibold">+</span>
        </button>
      ) : null}
    </div>
  );
}