import { useEffect, useState } from "react";
import { HelpCircle, X } from "lucide-react";
import { CATALOG_PRODUCTS } from "@/data/mockData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function AskModal() {
  const open = useUnmaskStore((s) => s.askModalOpen);
  const initialProductId = useUnmaskStore((s) => s.askModalProductId);
  const close = useUnmaskStore((s) => s.closeAskModal);
  const addQuestion = useUnmaskStore((s) => s.addQuestion);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  const [productId, setProductId] = useState(CATALOG_PRODUCTS[0].id);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [skinType, setSkinType] = useState("Combination");
  const [duration, setDuration] = useState("4 weeks");
  const [routine, setRoutine] = useState("Morning & Evening");

  useEffect(() => {
    if (initialProductId) setProductId(initialProductId);
  }, [initialProductId]);

  if (!open) return null;

  const submit = () => {
    if (title.trim().length < 6) return;
    addQuestion({
      title: title.trim(),
      body: body.trim() || title.trim(),
      productId,
      skinType,
      duration,
      routine,
    });
    setTitle("");
    setBody("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
      <div
        className={`w-full max-w-[540px] rounded-t-[32px] sm:rounded-[32px] p-6 space-y-4 shadow-2xl ${
          dark ? "bg-[#1A0A14] text-[#FFF8F4] border border-white/10" : "bg-[#FDFAF7] text-[#1C1917]"
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-[#A62B72] text-white flex items-center justify-center">
              <HelpCircle size={20} />
            </span>
            <div>
              <h2 className="text-lg font-bold">Ask the community</h2>
              <p className={`text-xs ${dark ? "text-white/65" : "text-[#5C534F]"}`}>
                Get real answers from Unmaskers who’ve used it.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            className="w-9 h-9 rounded-full bg-black/10 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold opacity-70">Product</label>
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

        <div className="space-y-1.5">
          <label className="text-xs font-semibold opacity-70">Your question</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Does this pill under sunscreen in humid weather?"
            className={`w-full rounded-2xl px-4 py-3 text-sm border outline-none ${
              dark
                ? "bg-white/10 border-white/15 text-white placeholder:text-white/45"
                : "bg-white border-[#E8E2DF]"
            }`}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold opacity-70">More context (optional)</label>
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share your skin type, what else is in your routine, or what you're hoping to avoid..."
            className={`w-full rounded-2xl p-3.5 text-sm border outline-none resize-none ${
              dark
                ? "bg-white/10 border-white/15 text-white placeholder:text-white/45"
                : "bg-white border-[#E8E2DF]"
            }`}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] font-semibold opacity-70">Skin type</label>
            <select
              value={skinType}
              onChange={(e) => setSkinType(e.target.value)}
              className={`w-full mt-1 rounded-xl px-2.5 py-2 text-xs border ${
                dark ? "bg-white/10 border-white/15 text-white" : "bg-white border-[#E8E2DF]"
              }`}
            >
              {["Combination", "Dry", "Oily", "Normal", "Sensitive"].map((x) => (
                <option key={x} value={x} className="text-black">
                  {x}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold opacity-70">Duration</label>
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className={`w-full mt-1 rounded-xl px-2.5 py-2 text-xs border ${
                dark ? "bg-white/10 border-white/15 text-white" : "bg-white border-[#E8E2DF]"
              }`}
            >
              {["Just starting", "2 weeks", "4 weeks", "3+ months"].map((x) => (
                <option key={x} value={x} className="text-black">
                  {x}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold opacity-70">Routine</label>
            <select
              value={routine}
              onChange={(e) => setRoutine(e.target.value)}
              className={`w-full mt-1 rounded-xl px-2.5 py-2 text-xs border ${
                dark ? "bg-white/10 border-white/15 text-white" : "bg-white border-[#E8E2DF]"
              }`}
            >
              {["Morning", "Night only", "Morning & Evening"].map((x) => (
                <option key={x} value={x} className="text-black">
                  {x}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          disabled={title.trim().length < 6}
          onClick={submit}
          className="w-full py-3.5 rounded-[20px] font-semibold text-white bg-[#A62B72] hover:bg-[#8E2260] disabled:opacity-45 cursor-pointer transition"
        >
          Post question to community
        </button>
      </div>
    </div>
  );
}
