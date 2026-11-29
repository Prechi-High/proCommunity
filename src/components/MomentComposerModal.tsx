import { useEffect, useState, type ChangeEvent } from "react";
import { Camera, Sparkles, Upload, X } from "lucide-react";
import { CATALOG_PRODUCTS } from "@/data/mockData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

const BEATS = ["My Morning ☀️", "GRWM", "Evening", "Currently Using"] as const;
const SKIN_TYPES = ["Combination", "Dry", "Oily", "Normal", "Sensitive"] as const;
const TIMELINES = ["Day 1", "Week 1", "Week 2", "Week 4", "Week 6", "Month 2"] as const;
const SAMPLE_PHOTOS = [
  "https://images.unsplash.com/photo-1616394584738-fc6e612125bb?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=80",
];

export function MomentComposerModal() {
  const open = useUnmaskStore((s) => s.momentComposerOpen);
  const initialBeat = useUnmaskStore((s) => s.momentComposerInitialBeat);
  const close = useUnmaskStore((s) => s.closeMomentComposer);
  const publishMoment = useUnmaskStore((s) => s.publishMoment);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  const [beat, setBeat] = useState<string>("My Morning ☀️");
  const [caption, setCaption] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string>(CATALOG_PRODUCTS[0].id);
  const [skinType, setSkinType] = useState<string>("Combination");
  const [timeline, setTimeline] = useState<string>("Week 2");
  const [photo, setPhoto] = useState<string>(SAMPLE_PHOTOS[0]);

  useEffect(() => {
    if (initialBeat) setBeat(initialBeat);
  }, [initialBeat]);

  if (!open) return null;

  const product = CATALOG_PRODUCTS.find((p) => p.id === selectedProductId);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = () => {
    if (!caption.trim()) return;
    publishMoment({
      caption: caption.trim(),
      momentBeat: beat,
      media: photo,
      product: product?.name,
      productId: product?.id,
      skinType,
      timeline,
    });
    setCaption("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 overflow-y-auto">
      <div
        className={`w-full max-w-[560px] max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] p-6 space-y-5 shadow-2xl ${
          dark ? "bg-[#1A0A14] text-[#FFF8F4] border border-white/10" : "bg-[#FDFAF7] text-[#1C1917]"
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#FF6B9D]/20 text-[#FF6B9D] flex items-center justify-center">
              <Camera size={18} />
            </span>
            <div>
              <h2 className="text-lg font-bold">Share your Unmask</h2>
              <p className={`text-xs ${dark ? "text-white/65" : "text-[#5C534F]"}`}>
                This is me. This is what I use. This is what happened.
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

        {/* Moment Beat */}
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider opacity-70">
            Choose your moment
          </label>
          <div className="flex flex-wrap gap-2">
            {BEATS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBeat(b)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer transition ${
                  beat === b
                    ? "bg-[#3D0F15] text-white"
                    : dark
                      ? "bg-white/10 text-white/80"
                      : "bg-[#F3ECEF] text-[#3D0F15]"
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        {/* Photo Picker */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider opacity-70">
              Moment visual
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF6B9D] cursor-pointer">
              <Upload size={14} />
              Upload photo
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {SAMPLE_PHOTOS.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setPhoto(src)}
                className={`relative aspect-[4/5] rounded-2xl overflow-hidden border-2 cursor-pointer ${
                  photo === src ? "border-[#FF6B9D]" : "border-transparent opacity-75 hover:opacity-100"
                }`}
              >
                <img src={src} alt={`Look ${i + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        {/* Product Attach */}
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider opacity-70">
            Tag a product
          </label>
          <select
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className={`w-full rounded-2xl px-4 py-3 text-sm border outline-none ${
              dark
                ? "bg-white/10 border-white/15 text-white"
                : "bg-white border-[#E8E2DF] text-[#1C1917]"
            }`}
          >
            {CATALOG_PRODUCTS.map((p) => (
              <option key={p.id} value={p.id} className="text-black">
                {p.brand} — {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Context Chips */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold opacity-70">Skin type</label>
            <select
              value={skinType}
              onChange={(e) => setSkinType(e.target.value)}
              className={`w-full rounded-2xl px-3 py-2.5 text-sm border ${
                dark
                  ? "bg-white/10 border-white/15 text-white"
                  : "bg-white border-[#E8E2DF] text-[#1C1917]"
              }`}
            >
              {SKIN_TYPES.map((s) => (
                <option key={s} value={s} className="text-black">
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold opacity-70">Timeline point</label>
            <select
              value={timeline}
              onChange={(e) => setTimeline(e.target.value)}
              className={`w-full rounded-2xl px-3 py-2.5 text-sm border ${
                dark
                  ? "bg-white/10 border-white/15 text-white"
                  : "bg-white border-[#E8E2DF] text-[#1C1917]"
              }`}
            >
              {TIMELINES.map((t) => (
                <option key={t} value={t} className="text-black">
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Caption */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider opacity-70">
            What happened?
          </label>
          <textarea
            rows={3}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Day one it felt light. Week two my barrier calmed down..."
            className={`w-full rounded-2xl p-3.5 text-sm border outline-none resize-none ${
              dark
                ? "bg-white/10 border-white/15 text-white placeholder:text-white/45"
                : "bg-white border-[#E8E2DF] text-[#1C1917] placeholder:text-[#8A8088]"
            }`}
          />
        </div>

        <button
          type="button"
          disabled={!caption.trim()}
          onClick={handleSubmit}
          className="w-full py-3.5 rounded-[20px] font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 transition"
          style={{
            background: "linear-gradient(135deg, #3D0F15 0%, #8E4052 100%)",
          }}
        >
          <Sparkles size={17} className="text-[#F0D99C]" />
          Post to Home & Story Rail
        </button>
      </div>
    </div>
  );
}
