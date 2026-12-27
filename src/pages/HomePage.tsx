import { useEffect, useMemo, useRef, useState } from "react";
import { UserPlus } from "lucide-react";
import {
  ChevronRight,
  HelpCircle,
  Layers,
  Plus,
  Sparkles,
  Tag,
  Trophy,
  Users,
} from "lucide-react";
import { authorInitials, EmptyState, SafeImage } from "@/components/ui/Primitives";
import { CommunityFeedCard } from "@/components/posts/CommunityPostViews";
import { filterCommunityPostsForHomeTab, type HomeFeedTab } from "@/services/communityPostRules";
import { useUnmaskStore } from "@/store/useUnmaskStore";

const QUICK_CATEGORIES = [
  { id: "questions", label: "Q&A", Icon: HelpCircle },
  { id: "products", label: "Products", Icon: Sparkles },
  { id: "routines", label: "Routines", Icon: Layers },
  { id: "circles", label: "Circles", Icon: Users },
  { id: "contests", label: "Moments", Icon: Trophy },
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
  const joinedCircles = useUnmaskStore((s) => s.joinedCircles);
  const moments = useUnmaskStore((s) => s.moments);
  const communityPosts = useUnmaskStore((s) => s.communityPosts);
  const communityFeedReady = useUnmaskStore((s) => s.communityFeedReady);
  const communityFeedHasMore = useUnmaskStore((s) => s.communityFeedHasMore);
  const communityFeedPage = useUnmaskStore((s) => s.communityFeedPage);
  const refreshCommunityFeed = useUnmaskStore((s) => s.refreshCommunityFeed);
  const setCreateSheetOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const publishNotice = useUnmaskStore((s) => s.publishNotice);
  const followedCreators = useUnmaskStore((s) => s.followedCreators);
  const creators = useUnmaskStore((s) => s.creators);
  const profile = useUnmaskStore((s) => s.profile);

  const [homeTab, setHomeTab] = useState<HomeFeedTab>("for_you");
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const peopleRailRef = useRef<HTMLDivElement | null>(null);
  const categoryRailRef = useRef<HTMLDivElement | null>(null);
  const [categoryAtEnd, setCategoryAtEnd] = useState(false);

  useEffect(() => {
    const rail = categoryRailRef.current;
    if (!rail) return;
    const update = () => setCategoryAtEnd(rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2);
    update();
    rail.addEventListener("scroll", update, { passive: true });
    return () => rail.removeEventListener("scroll", update);
  }, []);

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
      else setHomeTab("circles");
      return;
    }
    if (id === "questions") {
      const first = communityPosts.find((p) => p.type === "question") ?? communityPosts[0];
      if (first) navigateContext({ type: "post", id: first.id });
      return;
    }
    if (id === "contests") {
      const first = moments.find((moment) => !moment.circleId) ?? moments[0];
      if (first) navigateContext({ type: "moment", id: first.id });
      else setRoute("discover");
    }
  };

  const [seen, setSeen] = useState(12);
  const [sessionBias, setSessionBias] = useState<Record<string, number>>({});
  const rankedPosts = useMemo(() => {
    const base = filterCommunityPostsForHomeTab(communityPosts, homeTab, followedCreators);
    const authorLocationById = new Map(creators.map((c) => [c.id, c.location || ""]));
    const now = Date.now();
    return [...base].sort((a, b) => {
      const score = (post: typeof a) => {
        const ageHours = Math.max(0, (now - new Date(post.createdAt).getTime()) / 36e5);
        const followed = followedCreators[post.authorId] ? 8 : 0;
        const engagement = (post.likeCount + post.answerCount * 4 + post.shareCount * 3) * 0.15;
        const bias = sessionBias[post.type] ?? 0;
        const loc = (profile.location || "").toLowerCase();
        const authorLoc = (authorLocationById.get(post.authorId) || "").toLowerCase();
        const sameCountry = loc && authorLoc && (authorLoc.includes(loc) || loc.includes(authorLoc)) ? 4 : 0;
        return followed + engagement + bias + sameCountry + 12 / (ageHours + 2);
      };
      return score(b) - score(a);
    });
  }, [communityPosts, homeTab, followedCreators, sessionBias, profile.location, creators]);
  const visiblePosts = rankedPosts.slice(0, seen);

  // Order followed people by their most recent post timestamp
  const followedPeople = useMemo(() => {
    const latestPostByAuthor = new Map<string, number>();
    for (const post of communityPosts) {
      const ts = new Date(post.publishedAt || post.createdAt).getTime() || 0;
      const prev = latestPostByAuthor.get(post.authorId) ?? 0;
      if (ts > prev) latestPostByAuthor.set(post.authorId, ts);
    }

    return creators
      .filter((c) => followedCreators[c.id])
      .map((c) => ({
        creator: c,
        latestTs: latestPostByAuthor.get(c.id) ?? 0,
      }))
      .sort((a, b) => b.latestTs - a.latestTs);
  }, [creators, followedCreators, communityPosts]);

  const userInitials = useMemo(() => {
    const name = profile.displayName || profile.handle || "";
    return name ? authorInitials(name) : "";
  }, [profile.displayName, profile.handle]);

  const handleLoadMore = async () => {
    setLoadingMore(true);
    setFeedError(null);
    try {
      await refreshCommunityFeed(communityFeedPage + 1);
    } catch {
      setFeedError("Could not load more posts. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const handleRetry = async () => {
    setFeedError(null);
    try {
      await refreshCommunityFeed(1);
    } catch {
      setFeedError("Unable to refresh right now. Please try again.");
    }
  };

  const emptyCopy =
    homeTab === "following"
      ? {
          title: "No posts from people you follow",
          reason: "Follow Unmaskers to see their questions and experiences here.",
          actionLabel: "Browse Discover",
          onAction: () => setRoute("discover"),
        }
      : homeTab === "circles"
        ? {
            title: "No Circle posts yet",
            reason: "Posts shared with a Circle will appear in this feed.",
            actionLabel: "Explore Circles",
            onAction: () => {
              const firstCircle = circles[0];
              if (firstCircle) navigateContext({ type: "circle", id: firstCircle.id });
              else setRoute("discover");
            },
          }
        : {
            title: "Nothing here yet",
            reason: "Ask a question or share a lived experience to start the conversation.",
            actionLabel: "Create",
            onAction: () => setCreateSheetOpen(true),
          };

  return (
    <div
      data-home-feed="true"
      className="max-w-[640px] mx-auto pb-[var(--nav-clearance)] lg:pb-10"
    >
      {/* People Row */}
      <section aria-label="People you follow" className="pt-[var(--space-2)] h-[100px] overflow-hidden">
        <div
          ref={peopleRailRef}
          className="flex h-[92px] items-start gap-[var(--space-4)] overflow-x-auto no-scrollbar px-[var(--space-4)]"
        >
          {/* Current User ("Me") */}
          <div className="flex w-16 flex-col items-center gap-[var(--space-1)] shrink-0">
            <button
              type="button"
              aria-label="Create a post or experience"
              onClick={() => setCreateSheetOpen(true)}
              className="relative w-14 h-14 rounded-full border border-[var(--border)] bg-[var(--rose-bg)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
            >
              {profile.avatarUrl ? (
                <SafeImage
                  src={profile.avatarUrl}
                  alt={profile.displayName || "Me"}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span className="w-full h-full rounded-full bg-[var(--rose-bg)] text-[var(--tag)] flex items-center justify-center text-[18px] font-semibold select-none">
                  {userInitials || "U"}
                </span>
              )}
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[var(--brand)] text-white flex items-center justify-center ring-2 ring-[var(--bg)]"
              >
                <Plus size={12} strokeWidth={2.75} />
              </span>
            </button>
            <span className="text-[14px] font-medium leading-4 text-[var(--text-2)] text-center w-16 truncate">
              Me
            </span>
          </div>

          {/* Followed avatars or calm empty/loading state */}
          {!communityFeedReady && followedPeople.length === 0 ? (
            <div className="flex items-start gap-[var(--space-4)]" aria-busy="true" aria-label="Loading people">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col items-center gap-[6px] shrink-0">
                  <div className="w-14 h-14 rounded-full bg-[var(--pill-bg)] home-people-skeleton" />
                  <div className="w-10 h-3 rounded-full bg-[var(--pill-bg)] home-people-skeleton" />
                </div>
              ))}
            </div>
          ) : followedPeople.length === 0 ? (
            <button
              type="button"
              onClick={() => setRoute("discover")}
              className="flex w-16 flex-col items-center gap-[var(--space-1)] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 rounded-full"
            >
              <span className="text-[13px] text-[#8E8E93] leading-snug">
                Find people
              </span>
              <span className="shrink-0 inline-flex items-center gap-0.5 text-[13px] font-semibold text-[#7D1A24] dark:text-[#C4949B] whitespace-nowrap">
                Discover
                <ChevronRight size={15} strokeWidth={2.1} aria-hidden="true" />
              </span>
            </button>
          ) : (
            followedPeople.map(({ creator, latestTs }) => {
              const hasRecentPost = latestTs > Date.now() - 48 * 60 * 60 * 1000;
              return (
                <button
                  key={creator.id}
                  type="button"
                  aria-label={`View profile of ${creator.name}`}
                  onClick={() => navigateContext({ type: "creator", id: creator.id })}
                  className="flex w-16 flex-col items-center gap-[var(--space-1)] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 rounded-full"
                >
                  <div
                    className={`w-14 h-14 rounded-full p-[2px] transition-colors ${
                      hasRecentPost
                        ? "ring-2 ring-[var(--rose)]"
                        : "ring-1 ring-[var(--border)]"
                    }`}
                  >
                    <SafeImage
                      src={creator.avatar}
                      alt={creator.name}
                      className="w-full h-full rounded-full object-cover bg-[var(--surface)]"
                    />
                  </div>
                  <span className="w-16 text-[12px] font-medium leading-4 text-[var(--text-2)] text-center truncate">
                    {creator.name.split(" ")[0]}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Unified Segmented Feed Tabs + Quiet Category Chips */}
      <section aria-label="Feed filters">
        <div
          role="tablist"
          aria-label="Feed view"
          className="mx-[var(--space-4)] mt-[var(--space-2)] h-10 p-[3px] rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] grid grid-cols-3 items-center"
        >
          {HOME_TABS.map(({ id, label }) => {
            const active = homeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setHomeTab(id)}
                className={`h-9 rounded-[17px] text-[15px] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 ${
                  active
                    ? "font-semibold bg-[var(--brand)] text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                    : "font-medium bg-transparent text-[var(--text-2)]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div
          ref={categoryRailRef}
          aria-label="Quick categories"
          data-category-row="true"
          className="relative mt-[var(--space-3)] flex items-center gap-[var(--space-2)] overflow-x-auto no-scrollbar pl-[var(--space-4)] pr-[var(--space-4)]"
        >
          {QUICK_CATEGORIES.slice(0, 4).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleQuickCategory(id)}
              className="h-9 shrink-0 px-[14px] rounded-[var(--radius-chip)] bg-[var(--surface)] border border-[var(--border)] inline-flex items-center gap-[6px] text-[14px] font-medium text-[var(--text)] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
            >
              <Icon size={16} strokeWidth={1.85} className="text-[var(--text)] shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
          {!categoryAtEnd ? <span aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-9 w-6 bg-gradient-to-r from-transparent to-[var(--bg)]" /> : null}
        </div>
      </section>


      {Object.keys(joinedCircles).filter((id) => joinedCircles[id]).length > 0 ? (
        <section aria-label="Your Circles" className="mt-[var(--space-4)] h-[112px] overflow-hidden pb-[var(--space-2)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold text-[var(--text)]">Your Circles</h2>
            <button type="button" onClick={() => setHomeTab("circles")} className="min-h-11 px-2 -mr-2 text-[14px] font-semibold text-[var(--tag)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2">See all</button>
          </div>
          <div className="flex gap-[var(--space-4)] overflow-x-auto no-scrollbar px-[var(--space-4)]">
            {circles.filter((c) => joinedCircles[c.id]).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => navigateContext({ type: "circle", id: c.id })}
                className="flex w-16 flex-col items-center gap-[var(--space-1)] shrink-0"
              >
                <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface)] text-[18px] font-semibold text-[var(--tag)]">
                  {c.coverImage ? <img src={c.coverImage} alt="" className="h-full w-full object-cover" /> : (c.name || "C").charAt(0)}
                </span>
                <span className="w-16 truncate text-[12px] leading-4 text-center text-[var(--text)]">{c.name}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {publishNotice ? (
        <p
          className="rounded-[16px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] px-4 py-3 text-[13.5px] font-medium text-[#7D1A24] dark:text-[#C4949B]"
          role="status"
        >
          {publishNotice}
        </p>
      ) : null}

      {feedError ? (
        <div
          role="alert"
          className="rounded-[20px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] p-4 flex items-center justify-between gap-3"
        >
          <p className="text-[13.5px] text-[#7D1A24] dark:text-[#FFFFFF]">{feedError}</p>
          <button
            type="button"
            onClick={() => void handleRetry()}
            className="min-h-[36px] px-4 rounded-full bg-[#8B1E2B] text-white text-[13px] font-semibold cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* Feed Cards */}
      {!communityFeedReady && communityPosts.length === 0 ? (
        <div className="mt-[var(--space-4)] space-y-3" aria-busy="true" aria-label="Loading posts">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-[20px] bg-white dark:bg-[#1C1C1C] border border-black/[0.07] dark:border-white/[0.08] p-4 space-y-3"
            >
              <div className="w-20 h-5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-black/[0.06] dark:bg-white/[0.08] animate-pulse shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="w-32 h-3.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
                  <div className="w-44 h-3 rounded-full bg-black/[0.05] dark:bg-white/[0.06] animate-pulse" />
                </div>
              </div>
              <div className="space-y-2 pt-1">
                <div className="w-full h-3.5 rounded-full bg-black/[0.05] dark:bg-white/[0.06] animate-pulse" />
                <div className="w-3/4 h-3.5 rounded-full bg-black/[0.05] dark:bg-white/[0.06] animate-pulse" />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <div className="w-16 h-9 rounded-full bg-black/[0.05] dark:bg-white/[0.06] animate-pulse" />
                <div className="w-16 h-9 rounded-full bg-black/[0.05] dark:bg-white/[0.06] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : visiblePosts.length === 0 ? (
        <EmptyState
          title={emptyCopy.title}
          reason={emptyCopy.reason}
          actionLabel={emptyCopy.actionLabel}
          onAction={emptyCopy.onAction}
        />
      ) : (
        <div className="space-y-3">
          {visiblePosts.map((post) => (
            <CommunityFeedCard key={post.id} post={post} />
          ))}
          {seen < rankedPosts.length || communityFeedHasMore ? (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => {
                const batch = rankedPosts.slice(Math.max(0, seen - 12), seen);
                const next: Record<string, number> = { ...sessionBias };
                for (const post of batch) next[post.type] = (next[post.type] ?? 0) + 1;
                setSessionBias(next);
                if (seen >= rankedPosts.length && communityFeedHasMore) void handleLoadMore();
                setSeen((value) => value + 12);
              }}
              className="w-full min-h-[44px] rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[13.5px] font-semibold text-[#7D1A24] dark:text-[#FFFFFF] hover:bg-[#FAF7F7] dark:hover:bg-[#1C1C1C] transition-colors cursor-pointer disabled:opacity-50"
            >
              {loadingMore ? "Loading..." : "Refresh feed"}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default HomePage;