import { useState } from "react";
import {
  ArrowLeft,
  Check,
  CornerDownRight,
  MessageSquare,
  MoreVertical,
  Send,
  X,
} from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { INITIAL_CREATOR_QUESTIONS, type CreatorQuestionItem } from "@/data/runtimeCreatorStudio";
import { useUnmaskStore } from "@/store/useUnmaskStore";

interface CreatorQuestionsScreenProps {
  onBack: () => void;
}

export function CreatorQuestionsScreen({ onBack }: CreatorQuestionsScreenProps) {
  const addAnswer = useUnmaskStore((s) => s.addAnswer);
  const profile = useUnmaskStore((s) => s.profile);

  const [questions, setQuestions] = useState<CreatorQuestionItem[]>(INITIAL_CREATOR_QUESTIONS);
  const [activeTab, setActiveTab] = useState<"unanswered" | "answered">("unanswered");
  const [answeringQuestionId, setAnsweringQuestionId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState("");

  const unanswered = questions.filter((q) => !q.answered);
  const answered = questions.filter((q) => q.answered);

  const handleSendAnswer = (questionId: string) => {
    if (!answerDraft.trim()) return;

    // Call store addAnswer if matching question exists
    addAnswer({
      questionId,
      body: answerDraft.trim(),
      duration: "4 weeks",
      context: "Answer from Creator Studio",
    });

    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId
          ? {
              ...q,
              answered: true,
              answer: answerDraft.trim(),
              answeredAt: "Just now",
            }
          : q,
      ),
    );

    setAnswerDraft("");
    setAnsweringQuestionId(null);
  };

  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer hover:bg-[#F3E5E7] dark:hover:bg-[#251A1E] transition-colors shrink-0"
        >
          <ArrowLeft size={19} />
        </button>

        <div>
          <h1 className="font-serif text-[24px] sm:text-[28px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
            Questions
          </h1>
          <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
            Questions from your followers and Circle(s).
          </p>
        </div>
      </div>

      {/* Segmented Control Pills */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("unanswered")}
          className={`px-4 py-2 rounded-full text-[13px] font-bold transition-all cursor-pointer ${
            activeTab === "unanswered"
              ? "bg-[#690719] text-white shadow-sm"
              : "bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] text-[#6B575A] dark:text-[#A8A1A2] hover:text-[#22070B]"
          }`}
        >
          Unanswered ({unanswered.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("answered")}
          className={`px-4 py-2 rounded-full text-[13px] font-bold transition-all cursor-pointer ${
            activeTab === "answered"
              ? "bg-[#690719] text-white shadow-sm"
              : "bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] text-[#6B575A] dark:text-[#A8A1A2] hover:text-[#22070B]"
          }`}
        >
          Answered ({answered.length})
        </button>
      </div>

      {/* Questions List */}
      <div className="space-y-3">
        {(activeTab === "unanswered" ? unanswered : answered).map((q) => (
          <div
            key={q.id}
            className="p-4 rounded-[22px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs space-y-3"
          >
            {/* Header: Avatar, Name, Timestamp, Circle Badge */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <SafeImage
                  src={q.authorAvatar}
                  alt={q.authorName}
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-[#22070B] dark:text-[#F5F3F2] truncate">
                    {q.authorName}
                  </p>
                  <p className="text-[11px] text-[#6B575A] dark:text-[#A8A1A2] truncate">
                    {q.timeAgo} • <span className="font-medium text-[#690719] dark:text-[#D1687A]">{q.circleName}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Options"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B575A] hover:bg-black/5"
              >
                <MoreVertical size={16} />
              </button>
            </div>

            {/* Question Body */}
            <p className="text-[14px] text-[#22070B] dark:text-[#F5F3F2] leading-snug">
              {q.question}
            </p>

            {/* Answer Display (if Answered) */}
            {q.answered && q.answer && (
              <div className="p-3 rounded-[16px] bg-[#FAF4F4] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] space-y-1.5">
                <div className="flex items-center gap-2 text-[12px] font-bold text-[#690719] dark:text-[#D1687A]">
                  <SafeImage
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    className="w-5 h-5 rounded-full object-cover"
                  />
                  <span>Your Answer • {q.answeredAt || "Recently"}</span>
                </div>
                <p className="text-[13px] text-[#22070B] dark:text-[#F5F3F2] leading-relaxed">
                  {q.answer}
                </p>
              </div>
            )}

            {/* Unanswered: Answer Action Button or Inline Composer */}
            {!q.answered && (
              <>
                {answeringQuestionId === q.id ? (
                  <div className="space-y-2 pt-2 border-t border-[#EFE2E2] dark:border-[#261C1F]">
                    <textarea
                      rows={3}
                      autoFocus
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                      placeholder="Write your advice or answer..."
                      className="w-full p-3 rounded-[14px] bg-[#FAF4F4] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] text-[13px] text-[#22070B] dark:text-[#F5F3F2] focus:outline-none focus:border-[#690719] resize-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAnsweringQuestionId(null);
                          setAnswerDraft("");
                        }}
                        className="px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#6B575A] hover:bg-black/5"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendAnswer(q.id)}
                        disabled={!answerDraft.trim()}
                        className="px-4 py-1.5 rounded-full text-[12px] font-semibold bg-[#690719] text-white flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50 cursor-pointer"
                      >
                        <Send size={13} />
                        <span>Send Answer</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAnsweringQuestionId(q.id);
                        setAnswerDraft("");
                      }}
                      className="px-4 py-1.5 rounded-full text-[12px] font-bold bg-[#FAF2F2] dark:bg-[#1B1316] hover:bg-[#F3E5E7] dark:hover:bg-[#251A1E] text-[#690719] dark:text-[#D1687A] border border-[#690719]/15 dark:border-[#7A0B20]/30 inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                    >
                      <CornerDownRight size={14} />
                      <span>Answer</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        ))}

        {((activeTab === "unanswered" ? unanswered : answered).length === 0) && (
          <div className="py-12 text-center rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-6 space-y-2">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center">
              <Check size={22} />
            </div>
            <p className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
              {activeTab === "unanswered" ? "All caught up!" : "No answered questions yet"}
            </p>
            <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
              {activeTab === "unanswered"
                ? "You've answered all community and Circle questions."
                : "Questions you answer will appear here."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
