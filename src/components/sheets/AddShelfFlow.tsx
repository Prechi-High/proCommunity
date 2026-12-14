import { useEffect, useState, type ChangeEvent } from "react";
import { Camera, CheckCircle2, Loader2, Search, ShieldCheck, X } from "lucide-react";
import { BottomSheet, SafeImage } from "@/components/ui/Primitives";
import { searchProducts } from "@/services/catalogService";
import { identifyProductsFromPhoto, verifyShelfProduct } from "@/services/shelfService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Product } from "@/types/unmask";

type Mode = "choose" | "scan" | "search";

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
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    setMode("choose");
    setQuery("");
    setResults([]);
    setSelected(null);
    setPhoto(null);
    setPhotoPreview("");
    setMessage("");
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
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const products = await searchProducts(q);
      setResults(products);
      if (!products.length) {
        setMessage("We couldn't find that product in the catalog or online right now. Try the full brand + product name.");
      } else if (products.some((product) => product.id.startsWith("online:"))) {
        setMessage("This product isn't in the Unmask catalog yet. We found these matches online via Serper — select the correct one to confirm and add it with its image.");
      }
    } finally {
      setBusy(false);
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
    setPhotoPreview(URL.createObjectURL(file));

    try {
      const identified = await identifyProductsFromPhoto(file);
      if (identified.products.length) {
        setResults(identified.products);
        setMode("scan");
        setMessage(
          identified.query
            ? "We identified a likely product. Select the matching item below, then verify it with the same live photo."
            : "Select the matching product below.",
        );
      } else {
        setResults([]);
        setMessage(
          identified.error ||
            "We identified the photo, but that product is not in the Unmask database yet.",
        );
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not process the photo.");
    } finally {
      setBusy(false);
    }
  };

  const addSelected = async (verified = false) => {
    if (!selected || !requireAuth()) return;

    setBusy(true);
    setMessage("");
    try {
      if (verified) {
        if (!photo) {
          setMessage("Take a live photo of your shelf first.");
          return;
        }
        const verification = await verifyShelfProduct(selected, photo);
        if (!verification.ok) {
          setMessage(verification.reason || "Verification could not be completed.");
          return;
        }
        if (!verification.verified) {
          setMessage(
            verification.reason ||
              "We could not confirm that the photographed item matches this product.",
          );
          return;
        }
        await addToShelf({
          productId: selected.id,
          ownershipState: "owned",
          verifiedShelf: true,
          note: "",
          usageContext: "",
        });
        close();
        return;
      }

      await addToShelf({
        productId: selected.id,
        ownershipState: "owned",
        verifiedShelf: false,
        note: "",
        usageContext: "",
      });
      close();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add this product.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title="Add product to your Shelf"
      subtitle="Your Shelf contains the products you own. Add them by camera or search."
    >
      {mode === "choose" ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => { if (requireAuth()) setMode("scan"); }}
            className="w-full rounded-[18px] border border-[#E8E0E0] bg-[#FAF2F2] p-4 text-left flex gap-3 items-center"
          >
            <span className="w-11 h-11 rounded-full bg-[#690719] text-white flex items-center justify-center shrink-0">
              <Camera size={19} />
            </span>
            <span>
              <span className="block text-[15px] font-semibold">Take a photo of your shelf</span>
              <span className="block text-[12px] text-[#6B575A] mt-0.5">
                Unmask identifies products in the photo and can verify the one you select.
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => { if (requireAuth()) setMode("search"); }}
            className="w-full rounded-[18px] border border-[#E8E0E0] bg-white p-4 text-left flex gap-3 items-center"
          >
            <span className="w-11 h-11 rounded-full bg-[#F4E8EA] text-[#690719] flex items-center justify-center shrink-0">
              <Search size={19} />
            </span>
            <span>
              <span className="block text-[15px] font-semibold">Search and add manually</span>
              <span className="block text-[12px] text-[#6B575A] mt-0.5">
                Manual additions are added to your Shelf but are not verified automatically.
              </span>
            </span>
          </button>
        </div>
      ) : null}

      {mode === "scan" ? (
        <div className="space-y-3">
          <label className="w-full min-h-[48px] rounded-[14px] bg-[#690719] text-white font-semibold flex items-center justify-center gap-2 cursor-pointer">
            <Camera size={17} />
            <span>{photo ? "Retake shelf photo" : "Take shelf photo"}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhoto}
              className="sr-only"
            />
          </label>

          {photoPreview ? (
            <div className="relative rounded-[16px] overflow-hidden border border-[#E8E0E0]">
              <img src={photoPreview} alt="Shelf photo" className="w-full max-h-56 object-cover" />
              <span className="absolute top-2 left-2 rounded-full bg-black/65 text-white text-[11px] px-2.5 py-1">
                Live shelf photo
              </span>
            </div>
          ) : null}

          {results.length ? (
            <div className="space-y-2">
              <p className="text-[13px] font-semibold">Products found in your photo</p>
              {results.map((product) => (

                <button
                  key={product.id}
                  type="button"
                  onClick={() => setSelected(product)}
                  className={`w-full p-3 rounded-[14px] border flex items-center gap-3 text-left ${selected?.id === product.id ? "border-[#690719] bg-[#FAF2F2]" : "border-[#E8E0E0] bg-white"}`}
                >
                  <SafeImage src={product.heroImageUrl} alt={product.name} className="w-12 h-12 rounded-[10px] object-cover bg-[#F7F3F3]" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-semibold truncate">{product.name}</span>
                    <span className="block text-[12px] text-[#6B575A] truncate">{product.brand}</span>
                    {product.id.startsWith("online:") ? (
                      <span className="block text-[10px] text-[#690719] font-medium mt-0.5">Found online · confirm to add</span>
                    ) : null}
                  </span>
                  {selected?.id === product.id ? <CheckCircle2 size={18} className="text-[#690719]" /> : null}
                </button>
              ))}
            </div>
          ) : null}

          {selected ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void addSelected(false)}
              className="w-full min-h-[48px] rounded-[14px] bg-[#690719] text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {busy ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle2 size={17} />}
              Add selected product
            </button>
          ) : null}

          <p className="text-[11px] text-[#6B575A] text-center">
            Want ownership verification? You can verify the item later from your Shelf using a live photo.
          </p>
          <button type="button" onClick={() => setMode("choose")} className="w-full text-[13px] text-[#690719] font-semibold">
            Back to options
          </button>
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
            <button type="button" onClick={() => void handleSearch()} className="w-12 rounded-[12px] bg-[#690719] text-white flex items-center justify-center">
              {busy ? <Loader2 size={17} className="animate-spin" /> : <Search size={17} />}
            </button>
          </div>

          {results.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => setSelected(product)}
              className={`w-full p-3 rounded-[14px] border flex items-center gap-3 text-left ${selected?.id === product.id ? "border-[#690719] bg-[#FAF2F2]" : "border-[#E8E0E0] bg-white"}`}
            >
              <SafeImage src={product.heroImageUrl} alt={product.name} className="w-12 h-12 rounded-[10px] object-cover bg-[#F7F3F3]" />
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-semibold truncate">{product.name}</span>
                <span className="block text-[12px] text-[#6B575A] truncate">{product.brand}</span>
                    {product.id.startsWith("online:") ? (
                      <span className="block text-[10px] text-[#690719] font-medium mt-0.5">Found online · confirm to add</span>
                    ) : null}
              </span>
              {selected?.id === product.id ? <CheckCircle2 size={18} className="text-[#690719]" /> : null}
            </button>
          ))}

          {selected ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void addSelected(false)}
              className="w-full min-h-[48px] rounded-[14px] bg-[#690719] text-white font-semibold disabled:opacity-60"
            >
              Add selected product
            </button>
          ) : null}

          {message ? <p className="text-[12px] text-[#6B575A]">{message}</p> : null}

          <button type="button" onClick={() => setMode("choose")} className="w-full text-[13px] text-[#690719] font-semibold">
            Back to options
          </button>
        </div>
      ) : null}

      {mode !== "search" && message ? (
        <p className="mt-3 text-[12px] text-[#6B575A]">{message}</p>
      ) : null}

      {mode !== "choose" ? (
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute top-3 right-3 p-2 text-[#6B575A]"
        >
          <X size={18} />
        </button>
      ) : null}
    </BottomSheet>
  );
}
