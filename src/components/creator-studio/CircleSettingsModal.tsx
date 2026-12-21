import { useEffect, useState } from "react";
import { Check, Settings, X } from "lucide-react";
import { useUnmaskStore } from "@/store/useUnmaskStore";

interface CircleSettingsModalProps {
  circleId: string;
  open: boolean;
  onClose: () => void;
}

export function CircleSettingsModal({
  circleId,
  open,
  onClose,
}: CircleSettingsModalProps) {
  const circles = useUnmaskStore((s) => s.circles);
  const circle = circles.find((c) => c.id === circleId) || circles[0];

  const [name, setName] = useState(circle?.name || "");
  const [topic, setTopic] = useState(circle?.topic || "");
  const [description, setDescription] = useState(circle?.description || "");
  const [requireApproval, setRequireApproval] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    // Update circle in store
    const current = useUnmaskStore.getState().circles;
    useUnmaskStore.setState({
      circles: current.map((c) =>
        c.id === circleId
          ? {
              ...c,
              name: name.trim() || c.name,
              topic: topic.trim() || c.topic,
              description: description.trim() || c.description,
            }
          : c,
      ),
    });

    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Circle Settings"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div className="w-full max-w-md rounded-[28px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center">
              <Settings size={18} />
            </div>
            <h2 className="text-[18px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
              Circle Settings
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="w-11 h-11 rounded-full flex items-center justify-center text-[#6B575A] hover:bg-black/5"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
              Circle Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-[14px] bg-[#FAF4F4] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] text-[14px] text-[#22070B] dark:text-[#F5F3F2] focus:outline-none focus:border-[#690719]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
              Topic
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-[14px] bg-[#FAF4F4] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] text-[14px] text-[#22070B] dark:text-[#F5F3F2] focus:outline-none focus:border-[#690719]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3.5 rounded-[14px] bg-[#FAF4F4] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] text-[13px] text-[#22070B] dark:text-[#F5F3F2] focus:outline-none focus:border-[#690719] resize-none"
            />
          </div>

          <div className="space-y-3 pt-2 border-t border-[#EFE2E2] dark:border-[#261C1F]">
            <label className="flex items-center justify-between text-[13px] text-[#22070B] dark:text-[#F5F3F2] cursor-pointer">
              <span>Require approval for new members</span>
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
                className="w-4 h-4 accent-[#690719] rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between text-[13px] text-[#22070B] dark:text-[#F5F3F2] cursor-pointer">
              <span>Notify me of all questions & posts</span>
              <input
                type="checkbox"
                checked={notificationsEnabled}
                onChange={(e) => setNotificationsEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#690719] rounded cursor-pointer"
              />
            </label>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-[22px] bg-[#690719] text-white font-semibold text-[14px] flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer shadow-md"
            >
              {saved ? (
                <>
                  <Check size={18} />
                  <span>Saved!</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
