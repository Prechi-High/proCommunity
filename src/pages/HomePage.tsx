import { Bell, HelpCircle, Layers, Sparkles, Tag, Trophy, Users } from "lucide-react";
import { EmptyState } from "@/components/ui/Primitives";
import { CommunityFeedCard } from "@/components/posts/CommunityPostViews";
import { filterCommunityPostsForHomeTab, type HomeFeedTab } from "@/services/communityPostRules";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { useMemo, useState } from "react";

const QUICK_CATEGORIES = [
  { id: "questions", label: "Q&A", Icon: HelpCircle },
  { id: "products", label: "Products", Icon: Sparkles },
  { id: "routines", label: "Routines", Icon: Layers },
  { id: "circles", label: "Circles", Icon: Users },
  { id: "contests", label: "Content", Icon: Trophy },
  { id: "brands", label: "Brands", Icon: Tag },
] as const;

const HOME_TABS: Array<{ id: HomeFeedTab; label: string }> = [
  { id: "for_you", label: "For You" },
  { id: "following", label: "Following" },
  { id: "circles", label: "Circles" },
];

export function HomePage() {
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const circles = useUnmaskStore((s) => s.circles);
  const moments = useUnmaskStore((s) => s.moments);
  const setNotificationsOpen = useUnmaskStore((s) => s.setNotificationsOpen);
  const communityPosts = useUnmaskStore((s) => s.communityPosts);
  const communityFeedReady = useUnmaskStore((s) => s.communityFeedReady);
  const communityFeedHasMore = useUnmaskStore((s) => s.communityFeedHasMore);
  const communityFeedPage = useUnmaskStore((s) => s.communityFeedPage);
  const refreshCommunityFeed = useUnmaskStore((s) => s.refreshCommunityFeed);
  const setCreateSheetOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const publishNotice = useUnmaskStore((s) => s.publishNotice);
  const followedCreators = useUnmaskStore((s) => s.followedCreators);
  const [homeTab, setHomeTab] = useState<HomeFeedTab>("for_you");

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

  const visiblePosts = useMemo(
    () => filterCommunityPostsForHomeTab(communityPosts, homeTab, followedCreators),
    [communityPosts, homeTab, followedCreators],
  );

  const emptyCopy =
    homeTab === "following"
      ? {
          title: "No posts from people you follow",
          reason: "Follow creators to see their questions and experiences here.",
        }
      : homeTab === "circles"
        ? {
            title: "No Circle posts yet",
            reason: "Posts that mention a Circle will show up in this tab.",
          }
        : {
            title: "Nothing here yet",
            reason: "Ask a question or share an experience to start the feed.",
          };

  return (
    <div className="space-y-5 pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-0">
      <section className="flex items-start justify-between gap-3">
        <h1 className="font-sans text-[28px] sm:text-[32px] font-bold tracking-tight">Home</h1>
        <button
          type="button"
          aria-label="Notifications"
          onClick={() => setNotificationsOpen(true)}
          className="w-11 h-11 shrink-0 rounded-full border border-[#ECE8E8] dark:border-[#261C1F] inline-flex items-center justify-center text-[#690719] dark:text-[#D1687A]"
        >
          <Bell size={18} />
        </button>
      </section>

      <section aria-label="Feed tabs" className="flex gap-6 border-b border-[#ECE8E8] dark:border-[#261C1F]">
        {HOME_TABS.map(({ id, label }) => {
          const active = homeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setHomeTab(id)}
              className={`pb-3 text-[15px] font-semibold transition-colors relative cursor-pointer ${
                active ? "text-[#111111] dark:text-[#F5F3F2]" : "text-[#6B6B6B] dark:text-[#A8A1A2]"
              }`}
            >
              {label}
              {active ? (
                <span className="absolute left-0 right-0 -bottom-px h-[2px] rounded-full bg-[#690719] dark:bg-[#D1687A]" />
              ) : null}
            </button>
          );
        })}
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
      ) : visiblePosts.length === 0 ? (
        <EmptyState
          title={emptyCopy.title}
          reason={emptyCopy.reason}
          actionLabel={homeTab === "for_you" ? "Create" : undefined}
          onAction={homeTab === "for_you" ? () => setCreateSheetOpen(true) : undefined}
        />
      ) : (
        <div className="space-y-3">
          {visiblePosts.map((post) => (
            <CommunityFeedCard key={post.id} post={post} />
          ))}
          {homeTab === "for_you" && communityFeedHasMore ? (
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