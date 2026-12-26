import { useEffect, useState } from "react";
import { SharedRoutineCard } from "@/components/circles/SharedRoutineCard";
import { muted, secondaryButton } from "@/components/routine/routineUi";
import {
  addCircleContentReply,
  listCircleContentReplies,
  type CircleContentReply,
} from "@/services/circleService";

export function CircleContentThread({
  contentId,
  routineId,
  canSuggest,
  canReply,
}: {
  contentId: string;
  routineId?: string | null;
  canSuggest: boolean;
  canReply: boolean;
}) {
  const [replies, setReplies] = useState<CircleContentReply[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    void listCircleContentReplies([contentId])
      .then((rows) => {
        if (!stale) setReplies(rows);
      })
      .catch(() => {
        if (!stale) setReplies([]);
      });
    return () => {
      stale = true;
    };
  }, [contentId]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const reply = await addCircleContentReply(contentId, draft);
      setReplies((current) => [...current, reply]);
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post this reply.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 space-y-2">
      {routineId ? <SharedRoutineCard contentId={contentId} canSuggest={canSuggest} /> : null}
      {replies.map((reply) => (
        <div key={reply.id} className="rounded-[16px] bg-[#FBF7F7] px-3 py-2 dark:bg-[#1A1012]">
          <p className="text-[12px] font-semibold">{reply.authorName}</p>
          <p className="mt-0.5 text-[13px]">{reply.body}</p>
          {routineId ? <SharedRoutineCard contentId={contentId} canSuggest={canSuggest} /> : null}
        </div>
      ))}
      {canReply ? (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Write a reply"
            aria-label="Write a reply"
            className="min-h-[40px] flex-1 rounded-full border border-[#E8D8DA] bg-white px-3 text-[13px] dark:border-[#3A2A2E] dark:bg-[#120C0E]"
          />
          <button type="submit" disabled={busy || !draft.trim()} className={secondaryButton}>
            Reply
          </button>
        </form>
      ) : null}
      {error ? <p className={`text-[12px] ${muted}`}>{error}</p> : null}
    </div>
  );
}
