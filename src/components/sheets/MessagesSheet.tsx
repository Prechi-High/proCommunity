import { useState } from "react";
import { ArrowLeft, MessageSquare, Send } from "lucide-react";
import { BottomSheet, SafeImage } from "@/components/ui/Primitives";
import { MOCK_MESSAGE_THREADS, type MessageThread } from "@/data/runtimeData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function MessagesSheet() {
  const open = useUnmaskStore((s) => s.messagesOpen);
  const setOpen = useUnmaskStore((s) => s.setMessagesOpen);

  const [threads, setThreads] = useState<MessageThread[]>(MOCK_MESSAGE_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const activeThread = threads.find((t) => t.id === activeThreadId);

  const handleSend = () => {
    if (!replyText.trim() || !activeThreadId) return;
    const text = replyText.trim();
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThreadId
          ? { ...t, lastMessage: `You: ${text}`, timeAgo: "Just now", unread: false }
          : t,
      ),
    );
    setReplyText("");
  };

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        setOpen(false);
        setActiveThreadId(null);
      }}
      title="Messages"
      subtitle="Direct conversations with creators and Circle members"
    >
      <div className="space-y-4">
        {activeThread ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-[#E8E7E5] dark:border-[#261C1F]">
              <button
                type="button"
                onClick={() => setActiveThreadId(null)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                <ArrowLeft size={18} />
              </button>
              <SafeImage
                src={activeThread.avatar}
                alt={activeThread.name}
                className="w-9 h-9 rounded-full object-cover border border-[#E8E7E5] dark:border-[#261C1F]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                  {activeThread.name}
                </p>
                <p className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                  @{activeThread.handle}
                </p>
              </div>
            </div>

            <div className="py-4 space-y-3 min-h-[180px] max-h-[260px] overflow-y-auto">
              <div className="flex items-start gap-2.5">
                <SafeImage
                  src={activeThread.avatar}
                  alt={activeThread.name}
                  className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                />
                <div className="p-3 rounded-[16px] bg-[#F9F8F7] dark:bg-[#181013] border border-[#E8E7E5] dark:border-[#261C1F] text-[13.5px] text-[#111111] dark:text-[#F5F3F2] max-w-[82%]">
                  {activeThread.lastMessage}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[#E8E7E5] dark:border-[#261C1F]">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSend();
                }}
                placeholder={`Reply to ${activeThread.name}...`}
                className="flex-1 h-11 px-4 rounded-full bg-[#F5F1F1] dark:bg-[#120C0E] border border-[#ECE6E7] dark:border-[#261C1F] text-[13.5px] text-[#111111] dark:text-[#F5F3F2] outline-none"
              />
              <button
                type="button"
                onClick={handleSend}
                className="w-11 h-11 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white flex items-center justify-center shrink-0 cursor-pointer shadow-sm hover:brightness-110"
              >
                <Send size={17} />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {threads.map((thread) => (
              <button
                key={thread.id}
                type="button"
                onClick={() => setActiveThreadId(thread.id)}
                className={`w-full p-3.5 rounded-[16px] border text-left transition-colors cursor-pointer flex items-center gap-3 ${
                  thread.unread
                    ? "bg-[#F9F8F7] dark:bg-[#181013] border-[#690719]/30 dark:border-[#7A0B20]/60 font-semibold"
                    : "bg-[#FFFFFF] dark:bg-[#120C0E] border-[#E8E7E5] dark:border-[#261C1F]"
                }`}
              >
                <div className="relative shrink-0">
                  <SafeImage
                    src={thread.avatar}
                    alt={thread.name}
                    className="w-11 h-11 rounded-full object-cover border border-[#E8E7E5] dark:border-[#261C1F]"
                  />
                  {thread.unread ? (
                    <span className="absolute top-0 right-0 w-3 h-3 rounded-full bg-[#B31D38] dark:bg-[#D1687A] ring-2 ring-white dark:ring-[#0A0607]" />
                  ) : null}
                </div>

                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                      {thread.name}
                    </p>
                    <span className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0 tabular-nums">
                      {thread.timeAgo}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate font-normal">
                    {thread.lastMessage}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
