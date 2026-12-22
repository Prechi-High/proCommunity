import { useEffect, useState, type ChangeEvent } from "react";
import { ArrowRight, Camera, CheckCircle2, Loader2, Package, Search, Sparkles } from "lucide-react";
import { BottomSheet, SafeImage, UnmaskProgress } from "@/components/ui/Primitives";
import {
  ProductSearchError,
  getProductById,
  listCatalogVariants,
  searchProducts,
  suggestProducts,
  type ProductSuggestion,
} from "@/services/catalogService";
import {
  computeEstimatedFinishAt,
  formatSizeChip,
  parseSize,
  variantHasTrackableSize,
} from "@/services/depletion";
import { isCanonicalProductUuid } from "@/services/productIdentity";
import type { CatalogVariant } from "@/types/unmask";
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

function progressItems(stage: ProgressStage) {
  if (stage === "reading") return [
    { text: "Reading your product photo", source: "Unmask image check", icon: "sparkles" as const },
    { text: "Finding the brand and product", source: "Unmask product intelligence", icon: "search" as const },
    { text: "Getting the official variations", source: "Live Google/Serper search", icon: "web" as const },
    { text: "A new product is entering your Shelf 😍", source: "Unmask Shelf", icon: "package" as const },
  ];
  if (stage === "identifying") return [
    { text: "Checking the exact product name", source: "Unmask catalog", icon: "search" as const },
    { text: "Looking for the official product", source: "Live Google/Serper search", icon: "web" as const },
    { text: "Getting different variations so you can select", source: "Serper product search", icon: "web" as const },
    { text: "Matching the image to the exact product", source: "Unmask image matching", icon: "sparkles" as const },
  ];
  if (stage === "matching") return [
    { text: "Checking the official product name", source: "Unmask product intelligence", icon: "search" as const },
    { text: "Getting different variations so you can select", source: "Live Google/Serper search", icon: "web" as const },
    { text: "Matching the exact image", source: "Serper Images", icon: "web" as const },
    { text: "Cleaning up duplicate seller listings", source: "Unmask product intelligence", icon: "sparkles" as const },
  ];
  return [
    { text: "Adding your product to the Shelf", source: "Unmask Shelf", icon: "package" as const },
    { text: "A new product is entering your Shelf 😍", source: "Unmask Shelf", icon: "sparkles" as const },
    { text: "Making your Shelf look good", source: "Unmask Shelf", icon: "package" as const },
  ];
}

function ShelfAddDetails({
  variants,
  selectedVariantId,
  onSelectVariant,
  dailyUsage,
  onDailyUsageChange,
  submittedSize,
  onSubmittedSizeChange,
  previewFinishAt,
}: {
  variants: CatalogVariant[];
  selectedVariantId: string;
  onSelectVariant: (id: string) => void;
  dailyUsage: string;
  onDailyUsageChange: (v: string) => void;
  submittedSize: string;
  onSubmittedSizeChange: (v: string) => void;
  previewFinishAt: string | null;
}) {
  const chosen = variants.find((v) => v.id === selectedVariantId);
  const needsSize =
    chosen &&
    !variantHasTrackableSize(chosen.sizeValue, chosen.sizeUnit) &&
    !parseSize(submittedSize);

  return (
    <div className="rounded-[16px] border border-[#E8E0E0] bg-[#FFFBFB] p-3 space-y-3">
      <p className="text-[12px] font-semibold text-[#201316]">Size &amp; usage</p>
      {variants.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {variants.map((v) => {
            const active = v.id === selectedVariantId;
            const label = formatSizeChip(v.sizeValue, v.sizeUnit);
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectVariant(v.id)}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  active
                    ? "border-[#690719] bg-[#690719] text-white"
                    : "border-[#E0D4D6] bg-white text-[#4A383B]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : variants.length === 1 ? (
        <p className="text-[12px] text-[#6B575A]">Size · {formatSizeChip(variants[0].sizeValue, variants[0].sizeUnit)}</p>
      ) : null}

      {needsSize ? (
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[#6B575A]">We need the size once (e.g. 50 ml)</span>
          <input
            value={submittedSize}
            onChange={(e) => onSubmittedSizeChange(e.target.value)}
            placeholder="50 ml"
            className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8E0E0] bg-white text-[14px]"
          />
        </label>
      ) : null}

      <label className="block space-y-1">
        <span className="text-[11px] font-medium text-[#6B575A]">
          How much do you use per day? ({formatSizeChip(chosen?.sizeValue, chosen?.sizeUnit).replace("Standard", "product units")})
        </span>
        <input
          inputMode="decimal"
          value={dailyUsage}
          onChange={(e) => onDailyUsageChange(e.target.value)}
          placeholder="1"
          className="w-full min-h-[42px] px-3 rounded-[10px] border border-[#E8E0E0] bg-white text-[14px]"
        />
      </label>

      {previewFinishAt ? (
        <p className="text-[11px] text-[#176B57] font-medium">
          Est. empty {previewFinishAt}
        </p>
      ) : null}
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
          {product.source === "google_lens" ? (
            <span className="inline-flex items-center rounded-full border border-[#D6D9F0] bg-[#F1F3FF] px-2 py-0.5 text-[10px] font-semibold text-[#3D4E9A]">
              Visual product match
            </span>
          ) : product.source === "official" ? (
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
  const initialProductId = useUnmaskStore((s) => s.addShelfInitialProductId);
  const close = useUnmaskStore((s) => s.closeAddShelfModal);
  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);
  const addToShelf = useUnmaskStore((s) => s.addToShelf);
  const setAuthModalOpen = useUnmaskStore((s) => s.setAuthModalOpen);
  const setCreateRoutineModalOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);

  const [mode, setMode] = useState<Mode>("choose");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [suggestions, setSuggestions] = useState<ProductSuggestion[]>([]);
  const [selected, setSelected] = useState<Product | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ProgressStage>("idle");
  const [message, setMessage] = useState("");
  const [addedProduct, setAddedProduct] = useState<Product | null>(null);
  const [catalogVariants, setCatalogVariants] = useState<CatalogVariant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [dailyUsage, setDailyUsage] = useState("1");
  const [submittedSize, setSubmittedSize] = useState("");

  useEffect(() => {
    if (!open) return;
    setMode("choose");
    setQuery("");
    setResults([]);
    setSuggestions([]);
    setSelected(null);
    setPhoto(null);
    setPhotoPreview("");
    setMessage("");
    setBusy(false);
    setProgress("idle");
    setAddedProduct(null);
    setCatalogVariants([]);
    setSelectedVariantId("");
    setDailyUsage("1");
    setSubmittedSize("");
  }, [open]);

  useEffect(() => {
    if (!selected) {
      setCatalogVariants([]);
      setSelectedVariantId("");
      return;
    }
    if (!isCanonicalProductUuid(selected.id)) {
      setCatalogVariants([]);
      setSelectedVariantId(selected.catalogVariantId ?? "");
      return;
    }
    let live = true;
    void listCatalogVariants(selected.id).then((rows) => {
      if (!live) return;
      setCatalogVariants(rows);
      const preferred =
        selected.catalogVariantId && rows.some((r) => r.id === selected.catalogVariantId)
          ? selected.catalogVariantId
          : rows.length === 1
            ? rows[0].id
            : rows.find((r) => variantHasTrackableSize(r.sizeValue, r.sizeUnit))?.id ?? rows[0]?.id ?? "";
      setSelectedVariantId(preferred ?? "");
    });
    return () => {
      live = false;
    };
  }, [selected]);

  const previewFinishAt = (() => {
    const chosen = catalogVariants.find((v) => v.id === selectedVariantId);
    const parsed = submittedSize ? parseSize(submittedSize) : null;
    const sizeValue = chosen?.sizeValue ?? parsed?.value;
    const daily = Number(dailyUsage);
    if (sizeValue == null || !Number.isFinite(daily) || daily <= 0) return null;
    const finish = computeEstimatedFinishAt({
      sizeValue,
      remainingPercent: 100,
      dailyUsageAmount: daily,
    });
    return finish
      ? finish.toLocaleDateString(undefined, { month: "short", day: "numeric" })
      : null;
  })();

  useEffect(() => {
    if (!open || !initialProductId || !isCanonicalProductUuid(initialProductId)) return;
    let live = true;
    void getProductById(initialProductId).then((product) => {
      if (!live || !product) return;
      setSelected(product);
      setResults([product]);
      setMode("search");
    });
    return () => {
      live = false;
    };
  }, [open, initialProductId]);

  const requireAuth = () => {
    if (isAuthenticated) return true;
    close();
    setAuthModalOpen(true, "gateway");
    return false;
  };

  useEffect(() => {
    if (!open || mode !== "search" || query.trim().length < 2 || busy) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const items = await suggestProducts(query);
        setSuggestions(items);
      } catch (error) {
        if (error instanceof ProductSearchError) {
          setSuggestions([]);
          setMessage(
            error.status === "provider_error"
              ? "Live product search is temporarily unavailable. Please try again."
              : error.message,
          );
        }
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [open, mode, query, busy]);

  const handleSearch = async (overrideQuery?: string) => {
    if (!requireAuth()) return;
    const q = (overrideQuery ?? query).trim();
    if (q.length < 2) {
      setResults([]);
      setMessage("Enter at least 2 characters.");
      return;
    }
    setBusy(true);
    setProgress("matching");
    setMessage("");
    setSuggestions([]);
    setSelected(null);
    try {
      const products = await searchProducts(q);
      setResults(products);
      if (!products.length) {
        setMessage("No confident match yet. Try the full brand + official product name.");
      } else if (products.some((product) => product.source === "discovery" || product.source === "serper")) {
        setMessage("We searched the live web and grouped duplicate seller listings into unique products and sizes.");
      }
    } catch (error) {
      if (error instanceof ProductSearchError) {
        setMessage(
          error.status === "provider_error"
            ? "Live product search is temporarily unavailable. Please try again."
            : error.message,
        );
      } else {
        setMessage(error instanceof Error ? error.message : "Search failed. Please try again.");
      }
    } finally {
      setBusy(false);
      setProgress("idle");
    }
  };

  const handleSuggestionSelect = async (item: ProductSuggestion) => {
    const exact = [item.brand, item.name, item.variant].filter(Boolean).join(" ");
    setQuery(exact);
    setSuggestions([]);
    void handleSearch(exact);
  };

  const handlePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !requireAuth()) return;

    setPhoto(file);
    setSelected(null);
    setResults([]);
    setMessage("");
    setBusy(true);
    setProgress("reading");
    setPhotoPreview(URL.createObjectURL(file));

    try {
      const identified = await identifyProductsFromPhoto(file, setProgress);
      if (!identified.products.length) {
        setMessage(identified.error || "We couldn't confidently identify this product. Retake the photo with the full label visible.");
        return;
      }

      const highConfidence = identified.products[0];
      const autoResolve =
        highConfidence.resolutionDecision === "AUTO_RESOLVE" ||
        Number(highConfidence.resolutionScore ?? 0) >= 90;

      setMode("scan");
      setResults(identified.products.slice(0, 6));
      setSelected(autoResolve ? highConfidence : null);

      if (!autoResolve) {
        setMessage("We found possible matches. Choose the exact product shown in your photo, then we'll verify the photo before adding it.");
        return;
      }

      setProgress("identifying");
      setMessage("High-confidence match found. Verifying the item in your photo automatically…");
      const verification = await verifyShelfProduct(highConfidence, file, setProgress, false);
      if (!verification.ok || !verification.verified) {
        setMessage(
          verification.reason ||
            "We couldn't verify that the photo shows this exact product. Retake the photo with the full label visible.",
        );
        setSelected(null);
        return;
      }

      setMessage("Photo verified. Pick size and daily usage below, then add to your Shelf.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not process the photo.");
    } finally {
      setBusy(false);
      setProgress("idle");
    }
  };

  const addSelected = async () => {
    if (!selected || !requireAuth()) return;
    const daily = Number(dailyUsage);
    if (catalogVariants.length > 1 && !selectedVariantId) {
      setMessage("Choose a size before adding to your Shelf.");
      return;
    }
    const chosen = catalogVariants.find((v) => v.id === selectedVariantId);
    if (
      chosen &&
      !variantHasTrackableSize(chosen.sizeValue, chosen.sizeUnit) &&
      !parseSize(submittedSize) &&
      !selected.variantLabel
    ) {
      setMessage("Add the product size (e.g. 50 ml) so we can estimate when it runs out.");
      return;
    }

    setBusy(true);
    setProgress("adding");
    setMessage("");
    try {
      let verified = false;
      if (photo) {
        setProgress("identifying");
        const verification = await verifyShelfProduct(selected, photo, setProgress, false);
        if (!verification.ok || !verification.verified) {
          setMessage(
            verification.reason ||
              "We couldn't verify that the photo shows this exact product. Retake the photo with the full label visible.",
          );
          return;
        }
        verified = true;
      }

      const result = await addToShelf({
        productId: selected.id,
        product: selected,
        closeModal: false,
        ownershipState: "owned",
        verifiedShelf: verified,
        note: "",
        usageContext: "",
        variantId: selectedVariantId || selected.catalogVariantId,
        dailyUsageAmount: Number.isFinite(daily) && daily > 0 ? daily : undefined,
        submittedSizeLabel: submittedSize.trim() || undefined,
      });
      if (!result.ok) {
        setMessage(result.error || "Could not add this product to your Shelf.");
        return;
      }
      setAddedProduct(selected);
      setMessage(verified ? "Verified and added to your Shelf." : "Added to your Shelf.");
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
          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                close();
                setCreateRoutineModalOpen(true);
              }}
              className="w-full min-h-[48px] rounded-full bg-[#690719] text-white text-[14px] font-semibold cursor-pointer"
            >
              Build a routine with this product
            </button>
            <button type="button" onClick={() => close()} className="w-full min-h-[40px] text-[13px] font-semibold text-[#690719] cursor-pointer">
              Done for now
            </button>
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
              <span className="block text-[12px] text-[#6B575A] mt-0.5">Identify the product and verify it automatically from your photo.</span>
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

          {busy ? <UnmaskProgress items={progressItems(progress)} /> : null}

          {results.length ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold">Choose the exact product</p>
                <span className="text-[11px] text-[#806A6E]">{results.length} match{results.length === 1 ? "" : "es"}</span>
              </div>
              {!busy && suggestions.length ? (
            <div className="rounded-[16px] border border-[#E8E0E0] bg-white overflow-hidden shadow-sm">
              <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A7478]">Suggested product names</p>
              {suggestions.map((item, index) => (
                <button key={item.name + (item.variant ?? "") + index} type="button" onClick={() => void handleSuggestionSelect(item)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left border-t border-[#F0E8E9] hover:bg-[#FFF7F8] transition-colors">
                  {item.image ? <SafeImage src={item.image} alt={item.name} className="w-9 h-9 rounded-[9px] object-cover bg-[#F7F3F3] shrink-0" /> : <span className="w-9 h-9 rounded-[9px] bg-[#F7F0F2] text-[#690719] flex items-center justify-center shrink-0"><Search size={15} /></span>}
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold truncate">{item.name}</span>
                    <span className="block text-[11px] text-[#806A6E] truncate">{item.brand}{item.variant ? ` · ${item.variant}` : ""}</span>
                  </span>
                  <ArrowRight size={14} className="text-[#B7A7AA] shrink-0" />
                </button>
              ))}
            </div>
          ) : null}

          {results.map((product) => (
                <ProductResult key={product.id} product={product} selected={selected?.id === product.id} onSelect={() => setSelected(product)} />
              ))}
            </div>
          ) : null}

          {selected ? (
            <>
              <ShelfAddDetails
                variants={catalogVariants}
                selectedVariantId={selectedVariantId}
                onSelectVariant={setSelectedVariantId}
                dailyUsage={dailyUsage}
                onDailyUsageChange={setDailyUsage}
                submittedSize={submittedSize}
                onSubmittedSizeChange={setSubmittedSize}
                previewFinishAt={previewFinishAt}
              />
              <button type="button" disabled={busy} onClick={() => void addSelected()} className="w-full min-h-[50px] rounded-[15px] bg-[#690719] text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.99] transition-all">
                {busy ? <Loader2 size={17} className="animate-spin" /> : <Package size={17} />}
                Add selected product to Shelf
              </button>
            </>
          ) : null}

          <p className="text-[11px] text-[#6B575A] text-center">A product photo is checked automatically before it is added to your Shelf.</p>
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

          {busy ? <UnmaskProgress items={progressItems(progress)} /> : null}

          {results.map((product) => (
            <ProductResult key={product.id} product={product} selected={selected?.id === product.id} onSelect={() => setSelected(product)} />
          ))}

          {selected ? (
            <>
              <ShelfAddDetails
                variants={catalogVariants}
                selectedVariantId={selectedVariantId}
                onSelectVariant={setSelectedVariantId}
                dailyUsage={dailyUsage}
                onDailyUsageChange={setDailyUsage}
                submittedSize={submittedSize}
                onSubmittedSizeChange={setSubmittedSize}
                previewFinishAt={previewFinishAt}
              />
              <button type="button" disabled={busy} onClick={() => void addSelected()} className="w-full min-h-[50px] rounded-[15px] bg-[#690719] text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
                {busy ? <Loader2 size={17} className="animate-spin" /> : <Package size={17} />}
                Add selected product to Shelf
              </button>
            </>
          ) : null}

          {message ? <p className="text-[12px] text-[#6B575A]">{message}</p> : null}
          <button type="button" onClick={() => setMode("choose")} className="w-full text-[13px] text-[#690719] font-semibold">Back to options</button>
        </div>
      ) : null}

      {mode !== "search" && mode !== "success" && message ? <p className="mt-3 text-[12px] text-[#6B575A]">{message}</p> : null}
    </BottomSheet>
  );
}
