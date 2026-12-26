import { useEffect, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { supabase } from "@/services/authClient";
import { createCircle as createCircleRemote, getCircle } from "@/services/circleService";
import { acceptCircleTerms, updateCircleIdentity } from "@/services/circleProgramService";
import { routineErrorMessage } from "@/services/routineLifecycleService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

interface CreateCircleModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (circleId: string) => void;
}

const COVER_OPTIONS = [
  "/assets/journal/shine.webp",
  "/assets/journal/cleansing.webp",
  "/assets/journal/sensitivity.webp",
  "/assets/journal/skin-progress-example.webp",
];

export function CreateCircleModal({
  open,
  onClose,
  onCreated,
}: CreateCircleModalProps) {
  const createCircle = useUnmaskStore((s) => s.createCircle);

  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [tagline, setTagline] = useState("");
  const [selectedCover, setSelectedCover] = useState(COVER_OPTIONS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !topic.trim() || !description.trim() || !agreed || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      if (supabase) {
        const circleId = await createCircleRemote({
          name: name.trim(),
          topic: topic.trim(),
          description: description.trim(),
          tagline: tagline.trim() || undefined,
          visibility,
          coverPath: selectedCover.startsWith("/") ? undefined : selectedCover,
        });
        await updateCircleIdentity({ circleId, category: topic.trim() });
        await acceptCircleTerms(circleId);
        const store = useUnmaskStore.getState();
        const created = await getCircle(circleId);
        if (created) {
          store.upsertServerCircle(created);
        } else {
          await store.ensureCircleLoaded(circleId);
        }
        store.joinCircle(circleId);
        store.updateProfile({ isCreator: true });
        onCreated?.(circleId);
      } else {
        const created = createCircle({
          name: name.trim(),
          topic: topic.trim() || "Community routines & experiences",
          description:
            description.trim() || "A community dedicated to steady skin progress.",
          tagline: tagline.trim() || "Consistency Room",
          coverImage: selectedCover,
        });
        onCreated?.(created.id);
      }
      onClose();
    } catch (err) {
      setError(routineErrorMessage(err, "Could not create the Circle."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create a Circle"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div className="w-full max-w-md rounded-[28px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
            Create a Circle
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="w-11 h-11 rounded-full flex items-center justify-center text-[#6B575A] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Circle Name */}
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
              Circle Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Glow Circle 💛"
              className="w-full min-h-[44px] px-3.5 rounded-[14px] bg-[#FAF4F4] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] text-[14px] text-[#22070B] dark:text-[#F5F3F2] focus:outline-none focus:border-[#690719]"
            />
          </div>

          {/* Topic / Focus */}
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
              Category *
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. 4-week consistent routines & barrier proof"
              className="w-full min-h-[44px] px-3.5 rounded-[14px] bg-[#FAF4F4] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] text-[14px] text-[#22070B] dark:text-[#F5F3F2] focus:outline-none focus:border-[#690719]"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
              Description *
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tell your audience what this Circle is about..."
              className="w-full p-3.5 rounded-[14px] bg-[#FAF4F4] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] text-[13px] text-[#22070B] dark:text-[#F5F3F2] focus:outline-none focus:border-[#690719] resize-none"
            />
          </div>

          {/* Cover Visual Selection */}
          <div className="space-y-2">
            <label className="text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
              Cover Visual
            </label>
            <div className="grid grid-cols-4 gap-2">
              {COVER_OPTIONS.map((img) => {
                const active = selectedCover === img;
                return (
                  <button
                    key={img}
                    type="button"
                    onClick={() => setSelectedCover(img)}
                    className={`aspect-square rounded-[14px] overflow-hidden relative border cursor-pointer transition-all ${
                      active
                        ? "border-[#690719] ring-2 ring-[#690719]/25 scale-102"
                        : "border-[#EFE2E2] dark:border-[#261C1F] opacity-70 hover:opacity-100"
                    }`}
                  >
                    <SafeImage
                      src={img}
                      alt="Cover option"
                      className="w-full h-full object-cover"
                    />
                    {active && (
                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center text-white">
                        <Check size={16} strokeWidth={3} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">Visibility *</p>
            <div className="flex gap-2">
              {(["public", "private"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={visibility === item}
                  onClick={() => setVisibility(item)}
                  className={`h-10 flex-1 rounded-full text-[13px] font-semibold ${visibility === item ? "bg-[#690719] text-white" : "bg-[#FAF4F4] dark:bg-[#1B1316]"}`}
                >
                  {item === "public" ? "Public" : "Private"}
                </button>
              ))}
            </div>
            <p className="text-[12px] text-[#6B575A]">
              {visibility === "public" ? "Anyone can find and join." : "You approve every member."} You can add a background video in Circle settings.
            </p>
          </div>

          <label className="flex items-start gap-2 text-[13px] text-[#22070B] dark:text-[#F5F3F2]">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#690719]" />
            <span>I agree to the Circle creator terms.</span>
          </label>
          {error ? <p role="alert" className="text-[13px] font-semibold text-[#8B1E3C]">{error}</p> : null}

          {/* Submit */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={!name.trim() || !topic.trim() || !description.trim() || !agreed || submitting}
              className="w-full min-h-[48px] rounded-[22px] bg-gradient-to-r from-[#800A20] via-[#690719] to-[#500412] text-white font-semibold text-[14px] flex items-center justify-center gap-2 shadow-md cursor-pointer hover:opacity-95 disabled:opacity-50 transition-all"
            >
              <Plus size={17} strokeWidth={2.5} />
              <span>Create Circle</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
