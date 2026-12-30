import { useState } from "react";
import { Camera, ChevronRight, Layers, PackagePlus, Sparkles, Users } from "lucide-react";
import { BottomSheet } from "@/components/ui/Primitives";
import { AddShelfFlow } from "@/components/sheets/AddShelfFlow";
import { MomentSelectionFlow } from "@/components/sheets/MomentSelectionFlow";
import { AskAndExperienceFlow } from "@/components/sheets/AskAndExperienceFlow";
import { CircleCreationLanding } from "@/components/creator-studio/CircleCreationLanding";
import { AuthModal } from "@/components/auth/AuthModal";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { PostType } from "@/services/communityPostService";

function CreateSheet() {
  const open = useUnmaskStore((s) => s.createSheetOpen);
  const setOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const setCreateRoutineModalOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const [activePostFlow, setActivePostFlow] = useState<PostType | null>(null);
  const [circleOpen, setCircleOpen] = useState(false);

  const actions = [
    {
      id: "moment",
      title: "Post / Moment",
      detail: "Share a photo or video with the community.",
      Icon: Camera,
      onSelect: () => openMomentComposer(),
    },
    {
      id: "routine",
      title: "Create a Routine",
      detail: "Build a repeatable routine.",
      Icon: Layers,
      onSelect: () => { setOpen(false); setCreateRoutineModalOpen(true); },
    },
    {
      id: "shelf",
      title: "Show Your Shelf / Add Product",
      detail: "Add a product to your shelf.",
      Icon: PackagePlus,
      onSelect: () => { setOpen(false); openAddShelfModal(); },
    },
    {
      id: "question-experience",
      title: "Ask a Question / Share an Experience",
      detail: "Get real answers or share how a product has worked for you.",
      Icon: Sparkles,
      onSelect: () => {
        setOpen(false);
        setActivePostFlow("question");
      },
    },
    {
      id: "circle",
      title: "Create a Circle",
      detail: "Build a dedicated space for your followers to follow your routines, join challenges, and grow together.",
      Icon: Users,
      onSelect: () => { setOpen(false); setCircleOpen(true); },
    },
  ];

  return (
    <>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Create on Unmask"
        subtitle="Share real routine context with the community"
        sheetClassName="!max-h-[95dvh] !bg-[#FFF5F7] !text-[#270B12] border-[#F0D4DE]"
        contentClassName="px-4 pb-5 pt-2"
        titleClassName="!text-[26px] !leading-tight !font-extrabold !text-[#380613]"
        subtitleClassName="!text-[15px] !leading-relaxed !text-[#5E5154]"
      >
        <div className="space-y-2.5">
          {actions.map(({ id, title, detail, Icon, onSelect }, index) => (
            <button
              key={id}
              type="button"
              onClick={onSelect}
              className={`w-full min-h-[76px] p-4 rounded-[20px] border flex items-center gap-4 text-left cursor-pointer transition-colors ${
                index === 0
                  ? "min-h-[100px] border-[#FF7AA5] bg-gradient-to-r from-[#F20B61] to-[#A6003A] text-white shadow-[0_8px_22px_rgba(192,0,65,0.28)]"
                  : "border-[#EAB9CA] bg-[#FCE8EF] text-[#270B12] hover:border-[#B00B45]"
              }`}
            >
              <span className={`w-[58px] h-[58px] rounded-[18px] flex items-center justify-center shrink-0 ${index === 0 ? "bg-white/15 border border-white/30" : "text-[#A5003D]"}`}>
                <Icon size={32} strokeWidth={2.2} />
              </span>
              <span className="flex-1 min-w-0">
                <span className={`block text-[18px] leading-tight font-bold ${index === 4 ? "flex flex-wrap items-center gap-2" : ""}`}>
                  {title}
                  {index === 0 ? <Sparkles size={18} className="inline text-yellow-300" aria-hidden="true" /> : null}
                  {index === 4 ? <span className="rounded-full bg-[#D80A50] px-2.5 py-0.5 text-[12px] text-white">Creator</span> : null}
                </span>
                <span className={`mt-1 block text-[14px] leading-snug ${index === 0 ? "text-white/95" : "text-[#4D3038]"}`}>{detail}</span>
              </span>
              <ChevronRight size={24} strokeWidth={2.5} className={`shrink-0 ${index === 0 ? "text-white" : "text-[#A5003D]"}`} />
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
      <CircleCreationLanding open={circleOpen} onClose={() => setCircleOpen(false)}
        onSelect={(circleId) => { setCircleOpen(false); navigateContext({ type: "circle", id: circleId }); }}
        onCreated={(circleId) => navigateContext({ type: "circle", id: circleId })} />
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
