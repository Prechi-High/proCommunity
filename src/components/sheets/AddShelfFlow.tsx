import { useEffect, useState, type ChangeEvent } from "react";
import { ArrowRight, Camera, CheckCircle2, Loader2, Package, Search, Sparkles, X } from "lucide-react";
import { BottomSheet, SafeImage } from "@/components/ui/Primitives";
import { searchProducts } from "@/services/catalogService";
import { identifyProductsFromPhoto, verifyShelfProduct } from "@/services/shelfService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Product } from "@/types/unmask";

type Mode = "choose" | "scan" | "search" | "success";
type ProgressStage = "idle" | "reading" | "identifying" | "matching" | "adding";

function variantFromProduct(product: Product): string {
  if (product.variantLabel) return product.variantLabel;
  const match = product.name.match(/\b(\d+(?:\.\d+)?\s?(?:ml|mL|g|kg|oz|fl\.?\s?oz|lb|lbs|cl|l))\b/i);
  return match?.[1]?.replace(/\s+/g, " ").trim() || "";
}

function ProgressCard({ stage }: { stage: ProgressStage }) {
  if (stage === "idle") return null;
  const steps = [
    { id: "identifying", label: "Identifying your product" },
    { id: "matching", label: "Matching the exact product" },
    { id: "adding", label: "Adding it to your Shelf" },
  ] as const;
  const order = ["reading", "identifying", "matching", "adding"];
  const current = order.indexOf(stage);

  return (
    <div className="rounded-[18px] border border-[#E7D7DB] bg-gradient-to-br from-[#FFF8F8] to-white p-4 shadow-sm overflow-hidden">
      <div className="flex items-center gap-3 mb-3">
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#690719] text-white">
          {stage === "adding" ? <Package size={18} className="animate-bounce" /> : <Sparkles size={17} className="animate-pulse" />}
          <span className="absolute inset-0 rounded-full border border-[#690719]/20 animate-ping" />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#2B171B]">
            {stage === "reading" ? "Reading your photo" :
              stage === "identifying" ? "Finding the product" :
              stage === "matching" ? "Checking the best match" :
              "Building your Shelf"}
          </p>
          <p className="text-[11px] text-[#806A6E]">You can keep watching the progress — we’ll tell you when it’s done.</p>
        </div>
      </div>
      <div className="space-y-2">
        {steps.map((step, index) => {
          const stepOrder = index + 1;
          const done = stage === "adding" ? true : current > stepOrder;
          const active = stage !== "adding" && current === stepOrder;
          return (
            <div key={step.id} className="flex items-center gap-2.5">
              <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${done ? "bg-[#E6F4EE] border-[#B9DECE] text-[#176B57]" : active ? "bg-[#690719] border-[#690719] text-white" : "bg-white border-[#E6E0E0] text-[#A99A9D]"}`}>
                {done ? <CheckCircle2 size={12} /> : active ? <Loader2 size={11} className="animate-spin" /> : <span className="w-1.5 h-1.5 rounded-full bg-current" />}
              </span>
              <span className={`text-[11px] ${done || active ? "text-[#2B171B] font-medium" : "text-[#A99A9D]"}`}>{step.label}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 h-1.5 rounded-full bg-[#F0E7E9] overflow-hidden">
        <div
          className="h-full rounded-full bg-[#690719] transition-all duration-700"
          style={{ width: stage === "reading" ? "18%" : stage === "identifying" ? "45%" : stage === "matching" ? "72%" : "92%" }}
        />
      </div>
    </div>
  );
}

function ProductResult({ product, selected, onSelect }: { product: Product; selected: boolean; onSelect: () => void }) {
  const variant = variantFromProduct(product);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full p-3 rounded-[16px] border flex items-center gap-3 text-left transition-all duration-200 ${selected ? "border-[#690719] bg-[#FFF7F8] shadow-[0_6px_18px_rgba(105,7,25,0.10)] scale-[1.01]" : "border-[#E8E0E0] bg-white hover:border-[#CDB9BE]"}`}
    >
      <SafeImage src={product.heroImageUrl} alt={product.name} className="w-12 h-12 rounded-[11px] object-cover bg-[#F7F3F3] shrink-0" />
      <span className="flex-1 min-w-0">
        <span className="block text-[14px] font-semibold truncate">{product.name}</span>
        <span className="block text-[12px] text-[#6B575A] truncate">{product.brand}</span>
        <span className="flex items-center gap-1.5 mt-1 flex-wrap">
          {variant ? (
            <span className="inline-flex items-center rounded-full border border-[#BFDCD4] bg-[#EEF8F4] px-2 py-0.5 text-[10px] font-semibold text-[#176B57]">
              Size · {variant}
            </span>
          ) : null}
          {product.officialUrl ? (
            <span className="inline-flex items-center rounded-full border border-[#D6D9F0] bg-[#F1F3FF] px-2 py-0.5 text-[10px] font-semibold text-[#3D4E9A]">
              Official source
            </span>
          ) : product.source === "serper" ? (
            <span className="inline-flex items-center rounded-full border border-[#E7D7DB] bg-[#FFF5F7] px-2 py-0.5 text-[10px] font-semibold text-[#690719]">
              Live web result
            </span>
          ) : null}
        </span>
      </span>
      {selected ? <CheckCircle2 size={18} className="text-[#690719] shrink-0" /> : <ArrowRight size={16} className="text-[#B7A7AA] shrink-0" />}
    </button>
  );
}

export function AddShelfFlow() {
  const open = useUnmaskStore((s) => s.addShelfModalOpen);
  const close = useUnmaskStore((s) => s.closeAddShelfModal);
  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);
  const addToShelf = useUnmaskStore((s) => s.addToShelf);
  const setAuthModalOpen = useUnmaskStore((s) => s.setAuthModalOpen);

  const [mode, setMode] = useState<Mode>("choose");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ProgressStage>("idle");
  const [message, setMessage] = useState("");
  const [addedProduct, setAddedProduct] = useState<Product | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode("choose");
    setQuery("");
    setResults([]);
    setSelected(null);
    setPhoto(null);
    setPhotoPreview("");
    setMessage("");
    setBusy(false);
    setProgress("idle");
    setAddedProduct(null);
  }, [open]);

  const requireAuth = () => {
    if (isAuthenticated) return true;
    close();
    setAuthModalOpen(true, "gateway");
    return false;
  };

  const handleSearch = async () => {
    if (!requireAuth()) return;
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setMessage("Enter at least 2 characters.");
      return;
    }
    setBusy(true);
    setProgress("matching");
    setMessage("");
    setSelected(null);
    try {
      const products = await searchProducts(q);
      setResults(products);
      if (!products.length) {
        setMessage("No confident match yet. Try the full brand + official product name.");
      } else if (products.some((product) => product.source === "serper")) {
        setMessage("We searched the live web and grouped duplicate seller listings into unique products and sizes.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Search failed. Please try again.");
    } finally {
      setBusy(false);
      setProgress("idle");
    }
  };

  const handlePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !requireAuth()) return;

    setPhoto(file);
    setSelected(null);
    setMessage("");
    setBusy(true);
    setProgress("reading");
    setPhotoPreview(URL.createObjectURL(file));

    try {
      const identified = await identifyProductsFromPhoto(file, setProgress);
      if (identified.products.length) {
        setResults(identified.products);
        setMode("scan");
        setMessage(
          identified.query
            ? `We found ${identified.products.length} candidate${identified.products.length === 1 ? "" : "s"} for “${identified.query}”. Select the exact product and size.`
            : "Select the exact product and size below.",
        );
      } else {
        setResults([]);
        setMessage(identified.error || "We couldn't confidently match this product. Try a clearer photo.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not process the photo.");
    } finally {
      setBusy(false);
      setProgress("idle");
    }
  };

  const addSelected = async () => {
    if (!selected || !requireAuth()) return;

    setBusy(true);
    setProgress("adding");
    setMessage("");
    try {
      const result = await addToShelf({
        productId: selected.id,
        product: selected,
        closeModal: false,
        ownershipState: "owned",
        verifiedShelf: false,
        note: "",
        usageContext: "",
      });
      if (!result.ok) {
        setMessage(result.error || "Could not add this product to your Shelf.");
        return;
      }
      setAddedProduct(selected);
      setMode("success");
      window.setTimeout(() => close(), 1200);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add this product.");
    } finally {
      setBusy(false);
      setProgress("idle");
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title={mode === "success" ? "Shelf updated" : "Add product to your Shelf"}
      subtitle={mode === "success" ? "Your new product is now part of your Shelf." : "Your Shelf contains the products you own. Add them by camera or search."}
    >
      {mode === "success" && addedProduct ? (
        <div className="py-6 text-center space-y-4">
          <div className="relative mx-auto w-24 h-24">
            <div className="absolute inset-0 rounded-full bg-[#E6F4EE] animate-ping opacity-50" />
            <div className="relative w-24 h-24 rounded-full bg-[#176B57] text-white flex items-center justify-center shadow-lg">
              <Package size={34} className="animate-bounce" />
            </div>
            <Sparkles size={18} className="absolute -top-1 -right-1 text-[#690719] animate-pulse" />
          </div>
          <div>
            <p className="text-[18px] font-bold text-[#201316]">Added to your Shelf</p>
            <p className="text-[13px] text-[#6B575A] mt-1">{addedProduct.brand} · {addedProduct.name}</p>
          </div>
          <div className="mx-auto max-w-[260px] h-2 rounded-full bg-[#F0E7E9] overflow-hidden">
            <div className="h-full w-full rounded-full bg-[#176B57] animate-[pulse_1.2s_ease-in-out]" />
          </div>
        </div>
      ) : null}

      {mode === "choose" ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => { if (requireAuth()) setMode("scan"); }}
            className="w-full rounded-[18px] border border-[#E8E0E0] bg-[#FAF2F2] p-4 text-left flex gap-3 items-center transition-transform active:scale-[0.99]"
          >
            <span className="w-11 h-11 rounded-full bg-[#690719] text-white flex items-center justify-center shrink-0"><Camera size={19} /></span>
            <span>
              <span className="block text-[15px] font-semibold">Take a photo of your shelf</span>
              <span className="block text-[12px] text-[#6B575A] mt-0.5">Identify a product and choose the exact match. Verification can happen later.</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => { if (requireAuth()) setMode("search"); }}
            className="w-full rounded-[18px] border border-[#E8E0E0] bg-white p-4 text-left flex gap-3 items-center transition-transform active:scale-[0.99]"
          >
            <span className="w-11 h-11 rounded-full bg-[#F4E8EA] text-[#690719] flex items-center justify-center shrink-0"><Search size={19} /></span>
            <span>
              <span className="block text-[15px] font-semibold">Search and add manually</span>
              <span className="block text-[12px] text-[#6B575A] mt-0.5">Search our catalog first, then live web results when needed.</span>
            </span>
          </button>
        </div>
      ) : null}

      {mode === "scan" ? (
        <div className="space-y-3">
          <label className="w-full min-h-[48px] rounded-[14px] bg-[#690719] text-white font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform">
            <Camera size={17} />
            <span>{photo ? "Retake product photo" : "Take product photo"}</span>
            <input type="file" accept="image/*" capture="environment" onChange={handlePhoto} className="sr-only" />
          </label>

          {photoPreview ? (
            <div className="relative rounded-[16px] overflow-hidden border border-[#E8E0E0]">
              <img src={photoPreview} alt="Product photo" className="w-full max-h-56 object-cover" />
              <span className="absolute top-2 left-2 rounded-full bg-black/65 text-white text-[11px] px-2.5 py-1">Product photo</span>
            </div>
          ) : null}

          {busy ? <ProgressCard stage={progress} /> : null}

          {results.length ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold">Choose the exact product</p>
                <span className="text-[11px] text-[#806A6E]">{results.length} match{results.length === 1 ? "" : "es"}</span>
              </div>
              {results.map((product) => (
                <ProductResult key={product.id} product={product} selected={selected?.id === product.id} onSelect={() => setSelected(product)} />
              ))}
            </div>
          ) : null}

          {selected ? (
            <button type="button" disabled={busy} onClick={() => void addSelected()} className="w-full min-h-[50px] rounded-[15px] bg-[#690719] text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.99] transition-all">
              {busy ? <Loader2 size={17} className="animate-spin" /> : <Package size={17} />}
              Add selected product to Shelf
            </button>
          ) : null}

          <p className="text-[11px] text-[#6B575A] text-center">Ownership verification is optional. You can verify this item later from your Shelf.</p>
          <button type="button" onClick={() => setMode("choose")} className="w-full text-[13px] text-[#690719] font-semibold">Back to options</button>
        </div>
      ) : null}

      {mode === "search" ? (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void handleSearch(); }}
              placeholder="Search product or brand"
              className="flex-1 min-h-[46px] px-3 rounded-[12px] border border-[#E8E0E0] bg-[#FAF8F8]"
            />
            <button type="button" disabled={busy} onClick={() => void handleSearch()} className="w-12 rounded-[12px] bg-[#690719] text-white flex items-center justify-center disabled:opacity-60">
              {busy ? <Loader2 size={17} className="animate-spin" /> : <Search size={17} />}
            </button>
          </div>

          {busy ? <ProgressCard stage={progress} /> : null}

          {results.map((product) => (
            <ProductResult key={product.id} product={product} selected={selected?.id === product.id} onSelect={() => setSelected(product)} />
          ))}

          {selected ? (
            <button type="button" disabled={busy} onClick={() => void addSelected()} className="w-full min-h-[50px] rounded-[15px] bg-[#690719] text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
              {busy ? <Loader2 size={17} className="animate-spin" /> : <Package size={17} />}
              Add selected product to Shelf
            </button>
          ) : null}

          {message ? <p className="text-[12px] text-[#6B575A]">{message}</p> : null}
          <button type="button" onClick={() => setMode("choose")} className="w-full text-[13px] text-[#690719] font-semibold">Back to options</button>
        </div>
      ) : null}

      {mode !== "search" && mode !== "success" && message ? <p className="mt-3 text-[12px] text-[#6B575A]">{message}</p> : null}

      {mode !== "choose" && mode !== "success" ? (
        <button type="button" onClick={close} aria-label="Close" className="absolute top-3 right-3 p-2 text-[#6B575A]"><X size={18} /></button>
      ) : null}
    </BottomSheet>
  );
}
