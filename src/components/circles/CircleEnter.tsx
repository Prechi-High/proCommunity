import { CircleBackgroundMedia } from "@/components/circles/CircleBackgroundMedia";
import type { CircleIdentity } from "@/services/circleProgramService";

export function CircleEnter({
  circle,
  onBack,
  onEnter,
}: {
  circle: CircleIdentity;
  onBack: () => void;
  onEnter: () => void;
}) {
  return (
    <div className="relative mx-auto min-h-[100dvh] max-w-[480px] overflow-hidden bg-[#14060A] text-white">
      <CircleBackgroundMedia circleId={circle.id} mode="circle-home" chrome={false} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/35" />
      <button
        type="button"
        aria-label="Back"
        onClick={onBack}
        className="absolute left-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-[22px]"
      >
        ‹
      </button>
      <div className="absolute inset-x-0 bottom-0 z-10 px-6 pb-16 pt-24">
        <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-white/70">Circle</p>
        <h1 className="font-editorial mt-2 text-[40px] font-bold leading-[0.95]">{circle.name}</h1>
        <p className="mt-3 text-[14px] text-white/85">
          {circle.member_count} member{circle.member_count === 1 ? "" : "s"}
          {circle.visibility === "public" ? " · Public" : " · Private"}
        </p>
        {circle.description ? <p className="mt-3 max-w-[32ch] text-[15px] leading-6 text-white/90">{circle.description}</p> : null}
        <button
          type="button"
          onClick={onEnter}
          className="mt-6 inline-flex h-12 items-center rounded-full bg-white px-6 text-[14px] font-semibold text-[#2A060D]"
        >
          Enter Circle
        </button>
      </div>
    </div>
  );
}
