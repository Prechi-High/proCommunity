import { MomentCreationFlow } from "./MomentCreationFlow";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function MomentSelectionFlow() {
  const open = useUnmaskStore((state) => state.momentComposerOpen);
  const circleId = useUnmaskStore((state) => state.momentComposerInitialCircleId);
  const context = useUnmaskStore((state) => state.momentComposerContext);
  const close = useUnmaskStore((state) => state.closeMomentComposer);
  if (!open) return null;
  return <div role="dialog" aria-modal="true" aria-label="Create a Moment"
    className="fixed inset-0 z-[80] flex justify-center bg-black/60 sm:p-4">
    <div className="relative h-full w-full max-w-[560px] overflow-hidden shadow-2xl sm:rounded-[28px]">
      <MomentCreationFlow onClose={close} initialCircleId={circleId || undefined} initialContext={context} />
    </div>
  </div>;
}
