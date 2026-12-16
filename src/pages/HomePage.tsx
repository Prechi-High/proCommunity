import {
  HelpCircle,
  Layers,
  Plus,
  Sparkles,
  Tag,
  Trophy,
  Users,
} from "lucide-react";
import { EmptyState } from "@/components/ui/Primitives";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { HomeFeedFilter } from "@/types/unmask";

const QUICK_CATEGORIES = [
  { id: "questions", label: "Q&A", Icon: HelpCircle },
  { id: "products", label: "Products", Icon: Sparkles },
  { id: "routines", label: "Routines", Icon: Layers },
  { id: "circles", label: "Circles", Icon: Users },
  { id: "contests", label: "Content", Icon: Trophy },
  { id: "brands", label: "Brands", Icon: Tag },
] as const;

export function HomePage() {
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const moments = useUnmaskStore((s) => s.moments);
  const questions = useUnmaskStore((s) => s.questions);
  const routines = useUnmaskStore((s) => s.routines);
  const circles = useUnmaskStore((s) => s.circles);

  const handleQuickCategory = (id: (typeof QUICK_CATEGORIES)[number]["id"]) => {
    if (id === "products" || id === "brands") {
      setRoute("discover");
      return;
    }
    if (id === "routines") {
      setRoute("routine");
      return;
    }
    if (id === "circles") {
      const firstCircle = circles[0];
      if (firstCircle) navigateContext({ type: "circle", id: firstCircle.id });
      return;
    }
    if (id === "questions") {
      const firstQuestion = questions[0];
      if (firstQuestion) navigateContext({ type: "question", id: firstQuestion.id });
      return;
    }
    openMomentComposer();
  };

  const hasBackendContent =
    moments.length > 0 ||
    questions.length > 0 ||
    routines.length > 0 ||
    circles.length > 0;

  return (
    <div className="space-y-5 pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-0">
      <section className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-[28px] sm:text-[32px] font-bold tracking-tight">
            Home
          </h1>
          <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
            Real community content appears here when it exists in the database.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openMomentComposer()}
          className="min-h-[42px] px-4 rounded-full bg-[#690719] text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus size={16} />
          New Moment
        </button>
      </section>

      <section aria-label="Quick categories" className="flex gap-2 overflow-x-auto no-scrollbar">
        {QUICK_CATEGORIES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => handleQuickCategory(id)}
            className="min-h-[58px] min-w-[84px] px-3 rounded-[14px] border border-[#ECE8E8] dark:border-[#261C1F] bg-[#FAF8F8] dark:bg-[#120C0E] flex flex-col items-center justify-center gap-1.5 cursor-pointer"
          >
            <Icon size={17} className="text-[#690719] dark:text-[#D1687A]" />
            <span className="text-[11.5px] font-medium whitespace-nowrap">{label}</span>
          </button>
        ))}
      </section>

      {!hasBackendContent ? (
        <EmptyState
          title="Nothing here yet"
          reason="The home feed is intentionally empty until content is returned by the backend."
          actionLabel="Create the first Moment"
          onAction={() => openMomentComposer()}
        />
      ) : (
        <div className="rounded-[20px] border border-[#ECE8E8] dark:border-[#261C1F] p-5 text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
          Backend content is available. Feed rendering will use only those records.
        </div>
      )}
    </div>
  );
}
