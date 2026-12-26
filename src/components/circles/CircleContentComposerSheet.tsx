import { useState } from "react";
import { X } from "lucide-react";
import { ContextAttachmentPicker, type Attachments } from "@/components/circles/ContextAttachmentPicker";
import type { CircleComposerContentType } from "@/types/unmask";
import { publishCircleContent } from "@/services/circleService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

type Props = {
  open: boolean;
  onClose: () => void;
  onPublished?: () => void;
};

const LABELS: Record<CircleComposerContentType, string> = {
  story: "Circle Story",
  moment: "Circle Moment",
  question: "Ask the Circle",
  experience: "Share experience",
};

export function CircleContentComposerSheet({ open, onClose, onPublished }: Props) {
  const ctx = useUnmaskStore((s) => s.circleComposerContext);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState<Attachments>({});

  if (!open || !ctx) return null;
  const type = ctx.contentType ?? "moment";
  const attached: Attachments = {
    journeyId: ctx.journeyId,
    routineId: ctx.routineId,
    productId: ctx.productId,
    ...added,
  };

  const handlePublish = async () => {
    if (!body.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await publishCircleContent({
        circleId: ctx.circleId,
        type,
        body: body.trim(),
        activityId: ctx.activityId,
        journeyId: attached.journeyId,
        routineId: attached.routineId,
        productId: attached.productId,
      });
      setBody("");
      setAdded({});
      onPublished?.();
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Publish failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal
        className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold">{LABELS[type]}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="w-10 h-10 rounded-full flex items-center justify-center">
            <X size={18} />
          </button>
        </div>
        <p className="text-[12px] text-[#6B575A]">
          Posting in Circle context
          {ctx.activityId ? " · active activity" : ""}.
        </p>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          className="w-full px-3 py-2 rounded-xl border border-[#EFE2E2] dark:border-[#261C1F] bg-transparent"
          placeholder={
            type === "story"
              ? "What's happening now?"
              : type === "question"
                ? "What do you want to ask?"
                : "Share your update"
          }
        />
        <ContextAttachmentPicker
          value={attached}
          onChange={setAdded}
          locked={ctx.journeyId ? ["journey"] : []}
        />
        {err ? <p className="text-[12px] text-[#8B2942]">{err}</p> : null}
        <button
          type="button"
          disabled={busy || !body.trim()}
          onClick={() => void handlePublish()}
          className="w-full h-11 rounded-full bg-[#2A060D] dark:bg-[#F5F3F2] text-white dark:text-[#2A060D] font-semibold disabled:opacity-50"
        >
          {busy ? "Publishing…" : "Publish"}
        </button>
      </div>
    </div>
  );
}