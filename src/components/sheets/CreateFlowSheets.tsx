import { useState } from "react";
import { Camera, ChevronRight, HelpCircle, Layers, PackagePlus, Sparkles } from "lucide-react";
import { BottomSheet } from "@/components/ui/Primitives";
import { AddShelfFlow } from "@/components/sheets/AddShelfFlow";
import { MomentSelectionFlow } from "@/components/sheets/MomentSelectionFlow";
import { AskAndExperienceFlow } from "@/components/sheets/AskAndExperienceFlow";
import { AuthModal } from "@/components/auth/AuthModal";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { PostType } from "@/services/communityPostService";

function CreateSheet() {
  const open = useUnmaskStore((s) => s.createSheetOpen);
  const setOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const setCreateRoutineModalOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);

  const [activePostFlow, setActivePostFlow] = useState<PostType | null>(null);

  const actions = [
    {
      id: "moment",
      title: "Post / Moment",
      detail: "Share a photo or video with the community.",
      Icon: Camera,
      onSelect: () => openMomentComposer(),
    },
    {
      id: "question",
      title: "Ask a Question",
      detail: "Get real answers from people who actually use it.",
      Icon: HelpCircle,
      onSelect: () => {
        setOpen(false);
        setActivePostFlow("question");
      },
    },
    {
      id: "experience",
      title: "Share Experience",
      detail: "Document how a product behaves over time.",
      Icon: Sparkles,
      onSelect: () => {
        setOpen(false);
        setActivePostFlow("experience");
      },
    },
    {
      id: "routine",
      title: "Create Routine",
      detail: "Build a repeatable routine.",
      Icon: Layers,
      onSelect: () => setCreateRoutineModalOpen(true),
    },
    {
      id: "shelf",
      title: "Show Your Shelf / Add Product",
      detail: "Add a product to your shelf.",
      Icon: PackagePlus,
      onSelect: () => openAddShelfModal(),
    },
  ];

  return (
    <>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Create on Unmask"
        subtitle="Share real routine context with the community"
      >
        <div className="space-y-2.5">
          {actions.map(({ id, title, detail, Icon, onSelect }) => (
            <button
              key={id}
              type="button"
              onClick={onSelect}
              className="w-full min-h-[60px] p-3.5 rounded-[16px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] hover:border-[#690719]/45 flex items-center gap-3.5 text-left cursor-pointer"
            >
              <span className="w-10 h-10 rounded-[12px] bg-white dark:bg-[#241A1D] border border-[#E8E7E5] dark:border-[#2C2023] flex items-center justify-center text-[#690719] dark:text-[#D1687A] shrink-0">
                <Icon size={18} />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold text-[#111111] dark:text-[#F5F3F2]">{title}</p>
                <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] leading-snug">{detail}</p>
              </div>
              <ChevronRight size={16} className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0" />
            </button>
          ))}
        </div>
      </BottomSheet>

      {activePostFlow ? (
        <AskAndExperienceFlow
          mode={activePostFlow}
          open={!!activePostFlow}
          onClose={() => setActivePostFlow(null)}
        />
      ) : null}
    </>
  );
}

export function CreateFlowSheets() {
  return (
    <>
      <CreateSheet />
      <MomentSelectionFlow />
      <AddShelfFlow />
      <AuthModal />
    </>
  );
}
