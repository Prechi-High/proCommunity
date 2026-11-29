import { useState } from "react";
import { ArrowLeft, Check, MessageCircle, Send, ThumbsUp, X } from "lucide-react";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function QuestionDetailModal() {
  const questionId = useUnmaskStore((s) => s.selectedQuestionId);
  const setSelectedQuestionId = useUnmaskStore((s) => s.setSelectedQuestionId);
  const questions = useUnmaskStore((s) => s.questions);
  const helpfulAnswers = useUnmaskStore((s) => s.helpfulAnswers);
  const addAnswer = useUnmaskStore((s) => s.addAnswer);
  const toggleHelpfulAnswer = useUnmaskStore((s) => s.toggleHelpfulAnswer);
  const setSelectedProductId = useUnmaskStore((s) => s.setSelectedProductId);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  const [replyText, setReplyText] = useState("");
  const [duration, setDuration] = useState("4 weeks");
  const [sortHelpful, setSortHelpful] = useState(true);

  if (!questionId) return null;
  const question = questions.find((q) => q.id === questionId);
  if (!question) return null;

  const sortedAnswers = [...question.answers].sort((a, b) =>
    sortHelpful ? b.helpfulCount - a.helpfulCount : 0,
  );

  const handleSend = () => {
    if (replyText.trim().length < 2) return;
    addAnswer({
      questionId: question.id,
      body: replyText,
      duration,
      context: "Community member experience",
    });
    setReplyText("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 overflow-y-auto">
      <div
        className={`w-full max-w-[640px] max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] p-6 space-y-5 shadow-2xl ${
          dark ? "bg-[#120A0E] text-[#FFF8F4] border border-white/10" : "bg-[#FBF6F3] text-[#171018]"
        }`}
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSelectedQuestionId(null)}
            className="w-10 h-10 rounded-full bg-[#F6E8EA] text-[#1A1220] flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <span className="font-bold text-lg tracking-tight">
            Unmask<span className="text-[#E07A86]">*</span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedQuestionId(null)}
            className="w-10 h-10 rounded-full bg-[#F6E8EA] text-[#1A1220] flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F3E4F4] text-[#6A3A78] text-xs font-semibold">
          <MessageCircle size={14} /> Community Question
        </span>

        <h2 className="text-2xl font-bold leading-snug tracking-tight">{question.title}</h2>
        <p className={`text-sm leading-relaxed ${dark ? "text-white/80" : "text-[#4A3E48]"}`}>
          {question.body}
        </p>

        <div className="flex items-center gap-2 text-xs opacity-75">
          <span className="font-semibold">{question.author}</span>
          <span>· {question.createdAt}</span>
          {question.skinType ? <span>· {question.skinType} skin</span> : null}
        </div>

        {question.productName ? (
          <button
            type="button"
            onClick={() => {
              if (question.productId) {
                setSelectedQuestionId(null);
                setSelectedProductId(question.productId);
              }
            }}
            className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-left cursor-pointer ${
              dark ? "bg-white/5 border-white/10" : "bg-white border-[#EFE4E6]"
            }`}
          >
            {question.productImage ? (
              <img
                src={question.productImage}
                alt={question.productName}
                className="w-16 h-16 rounded-xl object-cover"
              />
            ) : null}
            <div className="flex-1">
              <p className="font-bold text-sm">{question.productName}</p>
              <p className="text-xs opacity-70">{question.productBrand}</p>
            </div>
            <span className="text-xs font-semibold px-3 py-1.5 rounded-full border border-[#E4D5DC]">
              View product →
            </span>
          </button>
        ) : null}

        {/* Composer */}
        <div
          className={`rounded-2xl p-4 border space-y-3 ${
            dark ? "bg-white/5 border-white/10" : "bg-white border-[#EFE4E6]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Share your experience</span>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="text-xs rounded-full px-3 py-1 bg-[#F6E8F1] text-[#6E3058] font-semibold"
            >
              {["7 days", "21 days", "4 weeks", "6 weeks", "3+ months"].map((d) => (
                <option key={d} value={d}>
                  Used {d}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Share what actually happened when you used it..."
            className={`w-full rounded-xl p-3 text-sm border outline-none resize-none ${
              dark ? "bg-black/30 border-white/15 text-white" : "bg-[#FBF6F3] border-[#E8E2DF]"
            }`}
          />
          <button
            type="button"
            disabled={replyText.trim().length < 2}
            onClick={handleSend}
            className="w-full py-2.5 rounded-full bg-[#6E1848] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
          >
            <Send size={15} />
            Post answer
          </button>
        </div>

        {/* Answers List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg">Answers ({sortedAnswers.length})</h3>
            <button
              type="button"
              onClick={() => setSortHelpful((v) => !v)}
              className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[#F6EEEF] text-[#3A2A36] cursor-pointer"
            >
              {sortHelpful ? "Sorted: Most helpful" : "Sorted: Newest"}
            </button>
          </div>

          {sortedAnswers.map((ans) => {
            const voted = !!helpfulAnswers[ans.id];
            return (
              <div
                key={ans.id}
                className={`rounded-2xl p-4 border space-y-2 ${
                  ans.isBrand
                    ? dark
                      ? "bg-[#2C1830] border-[#6A3A78]/40"
                      : "bg-[#F6EAF8] border-[#E4C4EE]"
                    : dark
                      ? "bg-white/5 border-white/10"
                      : "bg-white border-[#EFE4E6]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{ans.author}</span>
                      {ans.isBrand ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#E4C4EE] text-[#6A3A78] text-[10px] font-semibold">
                          Brand Response
                        </span>
                      ) : (
                        <Check size={14} className="text-[#7A4E86]" />
                      )}
                    </div>
                    <p className="text-[11px] opacity-65">
                      {[ans.duration, ans.context, ans.createdAt].filter(Boolean).join(" · ")}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleHelpfulAnswer(ans.id, question.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                      voted
                        ? "bg-[#6A3A78] text-white"
                        : "bg-[#F8E3F0] text-[#6A3A78]"
                    }`}
                  >
                    <ThumbsUp size={13} />
                    Helpful ({ans.helpfulCount})
                  </button>
                </div>
                <p className="text-sm leading-relaxed">{ans.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
