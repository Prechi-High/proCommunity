import { useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  MessageCircle,
  PackagePlus,
  ShieldCheck,
  Star,
  Store,
  X,
} from "lucide-react";
import { CATALOG_PRODUCTS } from "@/data/mockData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function ProductDetailModal() {
  const productId = useUnmaskStore((s) => s.selectedProductId);
  const setSelectedProductId = useUnmaskStore((s) => s.setSelectedProductId);
  const experiences = useUnmaskStore((s) => s.experiences);
  const questions = useUnmaskStore((s) => s.questions);
  const journeys = useUnmaskStore((s) => s.journeys);
  const savedProducts = useUnmaskStore((s) => s.savedProducts);
  const toggleSaveProduct = useUnmaskStore((s) => s.toggleSaveProduct);
  const addJourney = useUnmaskStore((s) => s.addJourney);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const setSelectedQuestionId = useUnmaskStore((s) => s.setSelectedQuestionId);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  const [tab, setTab] = useState<"know" | "stories" | "questions" | "buy">("know");

  if (!productId) return null;
  const product = CATALOG_PRODUCTS.find((p) => p.id === productId);
  if (!product) return null;

  const productExperiences = experiences.filter((e) => e.productId === product.id);
  const productQuestions = questions.filter((q) => q.productId === product.id);
  const isTracked = journeys.some((j) => j.productId === product.id);
  const isSaved = savedProducts.includes(product.id);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 overflow-y-auto">
      <div
        className={`w-full max-w-[660px] max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] shadow-2xl ${
          dark ? "bg-[#120A0E] text-[#FFF8F4] border border-white/10" : "bg-[#FDFAF7] text-[#1C1917]"
        }`}
      >
        {/* Hero */}
        <div className="relative h-60 sm:h-72 overflow-hidden">
          <img
            src={product.heroImageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(20,8,14,0.3) 0%, rgba(20,8,14,0.85) 100%)",
            }}
          />
          <button
            type="button"
            onClick={() => setSelectedProductId(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center cursor-pointer"
          >
            <X size={20} />
          </button>

          <div className="absolute bottom-4 left-5 right-5 text-white space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F0CF69]">
              <ShieldCheck size={15} />
              <span>{product.brand} · {product.category}</span>
            </div>
            <h2 className="text-2xl font-bold leading-tight">{product.name}</h2>
            <div className="flex items-center gap-3 text-xs text-white/85">
              <span className="inline-flex items-center gap-1">
                <Star size={13} className="fill-[#F0CF69] text-[#F0CF69]" />
                {product.rating.toFixed(1)} ({product.ratingCount.toLocaleString()} community ratings)
              </span>
              <span>· {productExperiences.length} lived stories</span>
              <span>· {productQuestions.length} questions</span>
            </div>
          </div>
        </div>

        {/* Action Bar */}
        <div className="px-5 pt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={isTracked}
            onClick={() =>
              addJourney({
                productId: product.id,
                productName: product.name,
                brand: product.brand,
                image: product.heroImageUrl,
                frequency: "Daily",
                visibility: "private",
                note: "Started tracking from product discovery.",
              })
            }
            className="flex-1 min-w-[160px] py-3 px-4 rounded-2xl font-semibold text-sm text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            style={{
              background: isTracked
                ? "#236044"
                : "linear-gradient(135deg, #3D0F15 0%, #70323E 100%)",
            }}
          >
            <PackagePlus size={17} />
            {isTracked ? "On your Shelf" : "Track on My Shelf"}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedProductId(null);
              openAskModal(product.id);
            }}
            className={`py-3 px-4 rounded-2xl font-semibold text-sm flex items-center gap-2 cursor-pointer border ${
              dark
                ? "border-white/20 text-white hover:bg-white/10"
                : "border-[#3D0F15]/20 text-[#3D0F15] bg-white hover:bg-[#F6ECEF]"
            }`}
          >
            <MessageCircle size={17} />
            Ask Community
          </button>

          <button
            type="button"
            onClick={() => toggleSaveProduct(product.id)}
            aria-label="Save product"
            className={`w-12 rounded-2xl border flex items-center justify-center cursor-pointer ${
              isSaved
                ? "bg-[#FF6B9D]/15 border-[#FF6B9D] text-[#FF6B9D]"
                : dark
                  ? "border-white/20 text-white"
                  : "border-[#E8E2DF] text-[#3D0F15]"
            }`}
          >
            <Bookmark size={18} className={isSaved ? "fill-[#FF6B9D]" : ""} />
          </button>
        </div>

        {/* Subtabs */}
        <div className="px-5 pt-4 flex gap-2 overflow-x-auto no-scrollbar border-b border-black/10 dark:border-white/10 pb-3">
          {[
            ["know", "What to know"],
            ["stories", `Lived stories (${productExperiences.length})`],
            ["questions", `Questions (${productQuestions.length})`],
            ["buy", "Where to buy"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as typeof tab)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                tab === id
                  ? "bg-[#3D0F15] text-white"
                  : dark
                    ? "bg-white/10 text-white/75"
                    : "bg-[#F3ECEF] text-[#3D0F15]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-5 space-y-5">
          {tab === "know" ? (
            <>
              <p className={`text-sm leading-relaxed ${dark ? "text-white/85" : "text-[#4A413D]"}`}>
                {product.description}
              </p>

              <div className={`rounded-2xl p-4 space-y-2.5 ${dark ? "bg-white/5" : "bg-[#E8F3ED]"}`}>
                <h3 className={`text-xs font-bold uppercase tracking-wider ${dark ? "text-[#8FD2A8]" : "text-[#236044]"}`}>
                  Claims & community evidence
                </h3>
                {product.claimsSummary.map((c) => (
                  <div key={c} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-[#236044]" />
                    <span>{c}</span>
                  </div>
                ))}
              </div>

              <div className={`rounded-2xl p-4 space-y-2.5 ${dark ? "bg-[#302715]" : "bg-[#FFF6E8]"}`}>
                <h3 className={`text-xs font-bold uppercase tracking-wider ${dark ? "text-[#E8B95A]" : "text-[#7A4B00]"}`}>
                  What to watch for
                </h3>
                {product.watchFor.map((w) => (
                  <div key={w} className="flex items-start gap-2 text-sm">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[#C9A227]" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider opacity-70 mb-2">
                  Key ingredients
                </h3>
                <div className="flex flex-wrap gap-2">
                  {product.keyIngredients.map((ing) => (
                    <span
                      key={ing}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                        dark ? "bg-white/10 text-white" : "bg-white border border-[#E8E2DF] text-[#1C1917]"
                      }`}
                    >
                      {ing}
                    </span>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {tab === "stories" ? (
            <div className="space-y-3">
              {productExperiences.length ? (
                productExperiences.map((exp) => (
                  <div
                    key={exp.id}
                    className={`rounded-2xl p-4 border space-y-2 ${
                      dark ? "bg-white/5 border-white/10" : "bg-white border-[#E8E2DF]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs opacity-70">
                      <span className="font-semibold">{exp.author} · {exp.skinType} skin</span>
                      <span>{exp.duration} · {exp.frequency}</span>
                    </div>
                    <h4 className="font-bold text-base">{exp.title}</h4>
                    <p className="text-sm opacity-85 leading-relaxed">{exp.body}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm opacity-70">
                  No full timeline stories logged for this product yet. Start yours on My Shelf!
                </p>
              )}
            </div>
          ) : null}

          {tab === "questions" ? (
            <div className="space-y-3">
              {productQuestions.length ? (
                productQuestions.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setSelectedProductId(null);
                      setSelectedQuestionId(q.id);
                    }}
                    className={`w-full text-left rounded-2xl p-4 border space-y-1.5 cursor-pointer ${
                      dark ? "bg-white/5 border-white/10" : "bg-white border-[#E8E2DF]"
                    }`}
                  >
                    <p className="font-bold text-sm">{q.title}</p>
                    <p className="text-xs opacity-70">
                      Asked by {q.author} · {q.answers.length} answers
                    </p>
                  </button>
                ))
              ) : (
                <p className="text-sm opacity-70">No community questions yet. Ask the first one!</p>
              )}
            </div>
          ) : null}

          {tab === "buy" ? (
            <div className="space-y-3">
              <p className="text-xs opacity-70">
                Unmask separates lived literacy from merchant listings. Always verify seals and batch codes.
              </p>
              {product.whereToBuy.map((store) => (
                <div
                  key={store.store}
                  className={`rounded-2xl p-4 border flex items-center justify-between ${
                    dark ? "bg-white/5 border-white/10" : "bg-white border-[#E8E2DF]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Store size={19} className="text-[#70323E]" />
                    <div>
                      <p className="font-semibold text-sm">{store.store}</p>
                      <p className="text-xs opacity-70">{store.note}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[#F6ECEF] text-[#3D0F15]">
                    Verified
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
