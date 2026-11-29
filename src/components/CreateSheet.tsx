import { Camera, MessageCircle, Package, Pencil, Search, X } from "lucide-react";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function CreateSheet() {
  const open = useUnmaskStore((s) => s.createSheetOpen);
  const setOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const setAddShelfModalOpen = useUnmaskStore((s) => s.setAddShelfModalOpen);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  if (!open) return null;

  const actions = [
    {
      title: "Create an Unmask",
      detail: "Share a moment, your routine, or a product experience.",
      Icon: Camera,
      gradient: "linear-gradient(135deg, #3D0F15 0%, #8E4052 100%)",
      onClick: () => openMomentComposer("My Morning ☀️"),
    },
    {
      title: "Share what happened",
      detail: "Photo, product, and your honest skin context.",
      Icon: Pencil,
      gradient: "linear-gradient(135deg, #236044 0%, #3D0F15 100%)",
      onClick: () => openMomentComposer("Currently Using"),
    },
    {
      title: "Ask before you buy",
      detail: "Ask people who actually tried it.",
      Icon: MessageCircle,
      gradient: "linear-gradient(135deg, #5C2834 0%, #C9A227 100%)",
      onClick: () => openAskModal(),
    },
    {
      title: "Know before you buy",
      detail: "Search products, brands, and lived experiences.",
      Icon: Search,
      gradient: "linear-gradient(135deg, #5B4A19 0%, #B68B35 100%)",
      onClick: () => {
        setOpen(false);
        setRoute("search");
      },
    },
    {
      title: "Track it over time",
      detail: "Start a private product timeline you can pin later.",
      Icon: Package,
      gradient: "linear-gradient(135deg, #1A0A14 0%, #70323E 100%)",
      onClick: () => setAddShelfModalOpen(true),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
      <div
        className={`w-full max-w-[540px] rounded-t-[32px] sm:rounded-[32px] p-6 space-y-4 shadow-2xl ${
          dark ? "bg-[#1A0A14] text-[#FFF8F4] border border-white/10" : "bg-[#FDFAF7] text-[#1C1917]"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight">What would you like to do?</h2>
            <p className={`text-sm mt-1 ${dark ? "text-white/70" : "text-[#5C534F]"}`}>
              Pick a way in. Share a moment, ask the community, or start a timeline.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-9 h-9 rounded-full bg-black/10 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {actions.map(({ title, detail, Icon, gradient, onClick }) => (
            <button
              key={title}
              type="button"
              onClick={onClick}
              className="rounded-[22px] p-4 text-left text-[#FFF8F4] flex flex-col justify-between min-h-[124px] cursor-pointer transition-transform hover:scale-[1.01] active:scale-[0.98]"
              style={{ background: gradient }}
            >
              <Icon size={24} />
              <div className="space-y-1 mt-3">
                <p className="font-semibold text-[15px] leading-snug">{title}</p>
                <p className="text-xs text-white/80 leading-relaxed">{detail}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
