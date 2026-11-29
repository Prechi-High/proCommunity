import { useState } from "react";
import { PackagePlus, X } from "lucide-react";
import { CATALOG_PRODUCTS } from "@/data/mockData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function AddShelfModal() {
  const open = useUnmaskStore((s) => s.addShelfModalOpen);
  const setOpen = useUnmaskStore((s) => s.setAddShelfModalOpen);
  const addJourney = useUnmaskStore((s) => s.addJourney);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  const [productId, setProductId] = useState(CATALOG_PRODUCTS[0].id);
  const [frequency, setFrequency] = useState("Every night");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [note, setNote] = useState("");

  if (!open) return null;

  const product = CATALOG_PRODUCTS.find((p) => p.id === productId) ?? CATALOG_PRODUCTS[0];

  const handleSave = () => {
    addJourney({
      productId: product.id,
      productName: product.name,
      brand: product.brand,
      image: product.heroImageUrl,
      frequency,
      visibility,
      note: note.trim() || "Starting point logged.",
    });
    setNote("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
      <div
        className={`w-full max-w-[500px] rounded-t-[32px] sm:rounded-[32px] p-6 space-y-4 shadow-2xl ${
          dark ? "bg-[#1A0A14] text-[#FFF8F4] border border-white/10" : "bg-[#FDFAF7] text-[#1C1917]"
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#3D0F15] text-[#F0CF69] flex items-center justify-center">
              <PackagePlus size={19} />
            </span>
            <div>
              <h2 className="text-lg font-bold">Start a product timeline</h2>
              <p className="text-xs opacity-70">Private by default. Share only when you choose.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-9 h-9 rounded-full bg-black/10 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold opacity-70">Select product</label>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className={`w-full rounded-2xl px-4 py-3 text-sm border ${
              dark ? "bg-white/10 border-white/15 text-white" : "bg-white border-[#E8E2DF]"
            }`}
          >
            {CATALOG_PRODUCTS.map((p) => (
              <option key={p.id} value={p.id} className="text-black">
                {p.brand} — {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold opacity-70">Frequency</label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className={`w-full mt-1 rounded-2xl px-3 py-2.5 text-sm border ${
                dark ? "bg-white/10 border-white/15 text-white" : "bg-white border-[#E8E2DF]"
              }`}
            >
              {["Every morning", "Every night", "Twice daily", "3x per week"].map((f) => (
                <option key={f} value={f} className="text-black">
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold opacity-70">Visibility</label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as "private" | "public")}
              className={`w-full mt-1 rounded-2xl px-3 py-2.5 text-sm border ${
                dark ? "bg-white/10 border-white/15 text-white" : "bg-white border-[#E8E2DF]"
              }`}
            >
              <option value="private" className="text-black">Private · just for you</option>
              <option value="public" className="text-black">Shared timeline</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold opacity-70">Day 1 starting note</label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="How does your skin feel before starting? Any other actives in your routine?"
            className={`w-full rounded-2xl p-3.5 text-sm border outline-none resize-none ${
              dark ? "bg-white/10 border-white/15 text-white" : "bg-white border-[#E8E2DF]"
            }`}
          />
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="w-full py-3.5 rounded-[20px] font-semibold text-white cursor-pointer"
          style={{
            background: "linear-gradient(135deg, #3D0F15 0%, #8E4052 100%)",
          }}
        >
          Add to My Unmask Shelf
        </button>
      </div>
    </div>
  );
}
