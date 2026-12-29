import { useEffect, useMemo, useRef, useState } from "react";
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
import { CircleFeedPost } from "@/components/circles/CircleFeedPost";
import { authorInitials, EmptyState, SafeImage } from "@/components/ui/Primitives";
import { CommunityFeedCard } from "@/components/posts/CommunityPostViews";
import {
  circleTimeAgo,
  cleanCirclePostBody,
  loadCircleFeedContent,
  resolveCircleJourneyCard,
  resolveCircleRoutineCard,
  type CircleFeedLoadResult,
} from "@/services/circleFeedService";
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
  const setPublishNotice = useUnmaskStore((s) => s.setPublishNotice);
  const publishNotice = useUnmaskStore((s) => s.publishNotice);
  const followedCreators = useUnmaskStore((s) => s.followedCreators);
  const creators = useUnmaskStore((s) => s.creators);
  const profile = useUnmaskStore((s) => s.profile);

  const routines = useUnmaskStore((s) => s.routines);
  const userJourneys = useUnmaskStore((s) => s.journeys);

  const [homeTab, setHomeTab] = useState<HomeFeedTab>("for_you");
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [circleFeed, setCircleFeed] = useState<CircleFeedLoadResult | null>(null);
  const [circleFeedLoading, setCircleFeedLoading] = useState(false);
  const [noticeVisible, setNoticeVisible] = useState(Boolean(publishNotice));
  const peopleRailRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!publishNotice) {
      setNoticeVisible(false);
      return;
    }
    setNoticeVisible(true);
    const fadeTimer = window.setTimeout(() => setNoticeVisible(false), 2800);
    const clearTimer = window.setTimeout(() => setPublishNotice(null), 3200);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(clearTimer);
    };
  }, [publishNotice, setPublishNotice]);

  const targetCircleIds = useMemo(() => {
    const joined = Object.keys(joinedCircles).filter((id) => joinedCircles[id]);
    return joined.length > 0 ? joined : circles.map((c) => c.id);
  }, [joinedCircles, circles]);

  useEffect(() => {
    if (homeTab !== "circles") return;
    let cancelled = false;
    setCircleFeedLoading(true);
    void loadCircleFeedContent({ circleIds: targetCircleIds, limit: 20 })
      .then((data) => {
        if (!cancelled) setCircleFeed(data);
      })
      .catch(() => {
        if (!cancelled) setCircleFeed({ moments: [], content: [], linkedJourneys: new Map(), linkedRoutines: new Map() });
      })
      .finally(() => {
        if (!cancelled) setCircleFeedLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [homeTab, targetCircleIds]);

  const circleFeedEntries = useMemo(() => {
    if (!circleFeed) return [];
    return [
      ...circleFeed.moments.map((moment) => ({
        kind: "moment" as const,
        id: moment.id,
        circleId: moment.circle_id ?? "",
        at: moment.created_at,
        moment,
      })),
      ...circleFeed.content.map((item) => ({
        kind: "content" as const,
        id: item.id,
        circleId: item.circleId,
        at: item.createdAt,
        item,
      })),
    ].sort((a, b) => b.at.localeCompare(a.at));
  }, [circleFeed]);

  const circleNameById = useMemo(
    () => new Map(circles.map((c) => [c.id, c.name])),
    [circles],
  );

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
      className="max-w-[640px] mx-auto space-y-4 pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-10"
    >
      {/* People Row */}
      <section aria-label="People you follow" className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        <div
          ref={peopleRailRef}
          className="flex items-start gap-3.5 overflow-x-auto no-scrollbar py-0.5"
        >
          {/* Current User ("Me") */}
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-label="Create a post or experience"
              onClick={() => setCreateSheetOpen(true)}
              className="relative w-14 h-14 rounded-full p-[2px] border border-black/[0.1] dark:border-white/[0.14] bg-white dark:bg-[#1C1C1C] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] focus-visible:ring-offset-2 active:scale-[0.97] transition-transform"
            >
              {profile.avatarUrl ? (
                <SafeImage
                  src={profile.avatarUrl}
                  alt={profile.displayName || "Me"}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <span className="w-full h-full rounded-full bg-[#FAF7F7] dark:bg-[#1C1C1C] text-[#7D1A24] dark:text-[#C4949B] flex items-center justify-center text-[15px] font-semibold tracking-tight select-none">
                  {userInitials || (
                    <Plus size={18} strokeWidth={1.9} className="text-[#8B1E2B] dark:text-[#C4949B]" />
                  )}
                </span>
              )}
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#8B1E2B] text-white flex items-center justify-center ring-2 ring-[#FAF7F7] dark:ring-[#121212]"
              >
                <Plus size={11} strokeWidth={2.75} />
              </span>
            </button>
            <span className="text-[12px] font-medium leading-none text-[#7D1A24] dark:text-[#FFFFFF] truncate max-w-[60px]">
              Me
            </span>
          </div>

          {/* Followed avatars or calm empty/loading state */}
          {!communityFeedReady && followedPeople.length === 0 ? (
            <div className="flex items-center gap-3.5" aria-busy="true" aria-label="Loading people">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex flex-col items-center gap-1.5 shrink-0">
                  <div className="w-14 h-14 rounded-full bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
                  <div className="w-9 h-2.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
                </div>
              ))}
            </div>
          ) : followedPeople.length === 0 ? (
            <button
              type="button"
              onClick={() => setRoute("discover")}
              className="flex-1 min-w-[210px] h-14 px-4 rounded-[16px] bg-white dark:bg-[#1C1C1C] border border-black/[0.07] dark:border-white/[0.08] shadow-[0_2px_10px_rgba(0,0,0,0.03)] dark:shadow-none flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#FAF7F7] dark:hover:bg-[#1C1C1C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
            >
              <span className="text-[13px] text-[#8E8E93] leading-snug">
                Follow people to see them here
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
                  className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group focus-visible:outline-none"
                >
                  <div
                    className={`w-14 h-14 rounded-full p-[2px] transition-colors ${
                      hasRecentPost
                        ? "ring-[1.5px] ring-[#7D1A24] dark:ring-[#C4949B]"
                        : "ring-1 ring-black/[0.08] dark:ring-white/[0.1]"
                    }`}
                  >
                    <SafeImage
                      src={creator.avatar}
                      alt={creator.name}
                      className="w-full h-full rounded-full object-cover bg-[#FAF7F7] dark:bg-[#1C1C1C]"
                    />
                  </div>
                  <span className="text-[12px] font-medium leading-none text-[#7D1A24] dark:text-[#FFFFFF] truncate max-w-[60px]">
                    {creator.name.split(" ")[0]}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Unified Segmented Feed Tabs + Quiet Category Chips */}
      <section aria-label="Feed filters" className="space-y-2.5">
        <div
          role="tablist"
          aria-label="Feed view"
          className="h-[44px] p-1 rounded-full bg-[#FAF7F7] dark:bg-[#1C1C1C] border border-black/[0.04] dark:border-white/[0.06] grid grid-cols-3 items-center"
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
                className={`h-[36px] rounded-full text-[13.5px] font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] ${
                  active
                    ? "bg-[#8B1E2B] text-white shadow-[0_2px_8px_rgba(139,30,43,0.22)] dark:shadow-none"
                    : "text-[#8E8E93] hover:text-[#141213] dark:hover:text-[#F5F3F2]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div
          aria-label="Quick categories"
          data-category-row="true"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 py-0.5 scroll-ps-4"
        >
          {QUICK_CATEGORIES.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleQuickCategory(id)}
              className="h-8 shrink-0 px-3 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.07] dark:border-white/[0.08] inline-flex items-center gap-1.5 text-[12px] font-medium text-[#141213] dark:text-[#FFFFFF] hover:bg-[#FAF7F7] dark:hover:bg-[#1C1C1C] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
            >
              <Icon size={13.5} strokeWidth={1.85} className="text-[#7D1A24] dark:text-[#C4949B] shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>


      {Object.keys(joinedCircles).filter((id) => joinedCircles[id]).length > 0 ? (
        <section aria-label="Your Circles" className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold">Your Circles</h2>
            <button type="button" onClick={() => setHomeTab("circles")} className="text-[12px] font-semibold text-[#8B1E2B]">See all</button>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4">
            {circles.filter((c) => joinedCircles[c.id]).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => navigateContext({ type: "circle", id: c.id })}
                className="flex min-w-[88px] flex-col items-center gap-1.5 shrink-0"
              >
                <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-[#F3E6E8] text-[18px] font-bold text-[#8B1E2B]">
                  {(c.avatarImage || c.coverImage) ? <img src={c.avatarImage || c.coverImage} alt="" className="h-full w-full object-cover" /> : (c.name || "C").charAt(0)}
                </span>
                <span className="max-w-[80px] truncate text-[11px] font-medium">{c.name}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {publishNotice ? (
        <p
          className={`rounded-[16px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] px-4 py-3 text-[13.5px] font-medium text-[#7D1A24] dark:text-[#C4949B] transition-opacity duration-300 ${noticeVisible ? "opacity-100" : "opacity-0"}`}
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
      {homeTab === "circles" ? (
        circleFeedLoading && circleFeedEntries.length === 0 ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading circle posts">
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
              </div>
            ))}
          </div>
        ) : circleFeedEntries.length === 0 ? (
          <EmptyState
            title={emptyCopy.title}
            reason={emptyCopy.reason}
            actionLabel={emptyCopy.actionLabel}
            onAction={emptyCopy.onAction}
          />
        ) : (
          <div className="space-y-3">
            {circleFeedEntries.map((entry) => {
              if (entry.kind === "moment") {
                const m = entry.moment;
                return (
                  <CircleFeedPost
                    key={entry.id}
                    theme="light"
                    circleId={entry.circleId}
                    circleName={circleNameById.get(entry.circleId)}
                    momentId={m.id}
                    authorId={m.author_id}
                    name={m.authorName}
                    avatar={m.authorAvatar}
                    time={circleTimeAgo(m.created_at)}
                    type={m.routine_id || m.journey_id || m.circle_journey_id ? "progress" : "update"}
                    body={cleanCirclePostBody(m.body)}
                    media={m.media}
                    attachedJourney={resolveCircleJourneyCard({
                      circleJourneyId: m.circle_journey_id ?? null,
                      journeyId: m.journey_id ?? null,
                      userJourneys,
                      linkedJourneys: circleFeed?.linkedJourneys ?? new Map(),
                    })}
                    attachedRoutine={resolveCircleRoutineCard({
                      routineId: m.routine_id ?? null,
                      routines,
                      linkedRoutines: circleFeed?.linkedRoutines ?? new Map(),
                    })}
                    onOpen={() => navigateContext({ type: "circle", id: entry.circleId, postId: m.id })}
                    onOpenCircle={(cid) => navigateContext({ type: "circle", id: cid })}
                    onOpenJourney={() => navigateContext({ type: "circle", id: entry.circleId })}
                  />
                );
              }
              const item = entry.item;
              return (
                <CircleFeedPost
                  key={entry.id}
                  theme="light"
                  circleId={item.circleId}
                  circleName={circleNameById.get(item.circleId)}
                  contentId={item.id}
                  authorId={item.authorId}
                  name={item.authorName}
                  avatar={item.authorAvatar}
                  time={circleTimeAgo(item.createdAt)}
                  type={item.type}
                  body={cleanCirclePostBody(item.body)}
                  media={item.media}
                  attachedJourney={resolveCircleJourneyCard({
                    circleJourneyId: null,
                    journeyId: item.journeyId,
                    userJourneys,
                    linkedJourneys: circleFeed?.linkedJourneys ?? new Map(),
                  })}
                  attachedRoutine={resolveCircleRoutineCard({
                    routineId: item.routineId,
                    contentId: item.id,
                    routines,
                    linkedRoutines: circleFeed?.linkedRoutines ?? new Map(),
                  })}
                  onOpen={() => navigateContext({ type: "circle", id: item.circleId, postId: item.id })}
                  onOpenCircle={(cid) => navigateContext({ type: "circle", id: cid })}
                  onOpenJourney={() => navigateContext({ type: "circle", id: item.circleId })}
                />
              );
            })}
          </div>
        )
      ) : !communityFeedReady && communityPosts.length === 0 ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading posts">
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
