import { HelpCircle, Layers, Sparkles, Tag, Trophy, Users } from "lucide-react";
import { EmptyState } from "@/components/ui/Primitives";
import { CommunityFeedCard } from "@/components/posts/CommunityPostViews";
import { useUnmaskStore } from "@/store/useUnmaskStore";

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
  const circles = useUnmaskStore((s) => s.circles);
  const communityPosts = useUnmaskStore((s) => s.communityPosts);
  const communityFeedReady = useUnmaskStore((s) => s.communityFeedReady);
  const moments = useUnmaskStore((s) => s.moments);
  const communityFeedHasMore = useUnmaskStore((s) => s.communityFeedHasMore);
  const communityFeedPage = useUnmaskStore((s) => s.communityFeedPage);
  const refreshCommunityFeed = useUnmaskStore((s) => s.refreshCommunityFeed);
  const setCreateSheetOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const publishNotice = useUnmaskStore((s) => s.publishNotice);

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
      const first = communityPosts[0];
      if (first) navigateContext({ type: "post", id: first.id });
      return;
    }
    if (id === "contests") {
      const first = moments.find((moment) => !moment.circleId) ?? moments[0];
      if (first) navigateContext({ type: "moment", id: first.id });
      else setRoute("discover");
    }
  };

  return (
    <div className="space-y-5 pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-0">
      <section className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-sans text-[28px] sm:text-[32px] font-bold tracking-tight">Home</h1>
          <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
            Questions and experiences from the community.
          </p>
        </div>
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

      {publishNotice ? (
        <p className="rounded-[14px] bg-[#F4F1F1] px-4 py-3 text-[14px] font-semibold text-[#690719]" role="status">
          {publishNotice}
        </p>
      ) : null}

      {!communityFeedReady && communityPosts.length === 0 ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading posts">
          <div className="h-28 rounded-[20px] bg-[#EFEAEA] dark:bg-[#2A1E22] animate-pulse" />
          <div className="h-28 rounded-[20px] bg-[#EFEAEA] dark:bg-[#2A1E22] animate-pulse" />
        </div>
      ) : communityPosts.length === 0 ? (
        <EmptyState
          title="Nothing here yet"
          reason="Ask a question or share an experience to start the feed."
          actionLabel="Create"
          onAction={() => setCreateSheetOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {communityPosts.map((post) => (
            <CommunityFeedCard key={post.id} post={post} />
          ))}
          {communityFeedHasMore ? (
            <button
              type="button"
              onClick={() => void refreshCommunityFeed(communityFeedPage + 1)}
              className="w-full min-h-[44px] rounded-full border border-[#E8E7E5] text-[14px] font-semibold"
            >
              Load more
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
