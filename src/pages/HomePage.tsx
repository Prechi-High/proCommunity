import { useEffect, useMemo, useRef, useState } from "react";
import {
  HelpCircle,
  Layers,
  Plus,
  Sparkles,
  Tag,
  Trophy,
  Users,
  UserPlus,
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
    return (
    <div data-home-feed="true" className="max-w-[640px] mx-auto pb-[var(--nav-clearance)] lg:pb-10">
      <section aria-label="People you follow" className="pt-[var(--space-2)] h-[100px] overflow-hidden">
        <div ref={peopleRailRef} className="flex h-[92px] items-start gap-[var(--space-4)] overflow-x-auto no-scrollbar px-[var(--space-4)]">
          <div className="flex w-16 flex-col items-center gap-[var(--space-1)] shrink-0">
            <button type="button" aria-label="Create a post or experience" onClick={() => setCreateSheetOpen(true)} className="relative w-14 h-14 rounded-full border border-[var(--border)] bg-[var(--rose-bg)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2">
              {profile.avatarUrl ? <SafeImage src={profile.avatarUrl} alt={profile.displayName || "Me"} className="w-full h-full rounded-full object-cover" /> : <span className="w-full h-full rounded-full bg-[var(--rose-bg)] text-[var(--tag)] flex items-center justify-center text-[18px] font-semibold select-none">{userInitials || "U"}</span>}
              <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[var(--brand)] text-white flex items-center justify-center ring-2 ring-[var(--bg)]"><Plus size={12} strokeWidth={2.75} /></span>
            </button>
            <span className="w-16 text-[12px] font-medium leading-4 text-[var(--text-2)] text-center truncate">Me</span>
          </div>
          {!communityFeedReady && followedPeople.length === 0 ? (
            <div className="flex items-start gap-[var(--space-4)]" aria-busy="true" aria-label="Loading people">
              {[0, 1, 2].map((i) => <div key={i} className="flex w-16 flex-col items-center gap-[var(--space-1)] shrink-0"><div className="w-14 h-14 rounded-full bg-[var(--pill-bg)] home-people-skeleton" /><div className="w-10 h-3 rounded-full bg-[var(--pill-bg)] home-people-skeleton" /></div>)}
            </div>
          ) : followedPeople.length === 0 ? (
            <button type="button" aria-label="Find people" onClick={() => setRoute("discover")} className="flex w-16 flex-col items-center gap-[var(--space-1)] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 rounded-full">
              <span className="w-14 h-14 rounded-full border-[1.5px] border-dashed border-[var(--border-strong)] flex items-center justify-center text-[var(--tag)]"><UserPlus size={22} strokeWidth={1.7} aria-hidden="true" /></span>
              <span className="w-16 text-[12px] font-medium leading-4 text-[var(--text-2)] text-center truncate">Find people</span>
            </button>
          ) : followedPeople.map(({ creator, latestTs }) => {
            const hasRecentPost = latestTs > Date.now() - 48 * 60 * 60 * 1000;
            return <button key={creator.id} type="button" aria-label={`View profile of ${creator.name}`} onClick={() => navigateContext({ type: "creator", id: creator.id })} className="flex w-16 flex-col items-center gap-[var(--space-1)] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 rounded-full">
              <div className={`w-14 h-14 rounded-full p-[2px] ${hasRecentPost ? "ring-2 ring-[var(--rose)]" : "ring-1 ring-[var(--border)]"}`}><SafeImage src={creator.avatar} alt={creator.name} className="w-full h-full rounded-full object-cover bg-[var(--surface)]" /></div>
              <span className="w-16 text-[12px] font-medium leading-4 text-[var(--text-2)] text-center truncate">{creator.name.split(" ")[0]}</span>
            </button>;
          })}
        </div>
      </section>

      <section aria-label="Feed filters">
        <div role="tablist" aria-label="Feed view" className="mx-[var(--space-4)] mt-[var(--space-2)] h-10 p-[3px] rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] grid grid-cols-3 items-center">
          {HOME_TABS.map(({ id, label }) => {
            const active = homeTab === id;
            return <button key={id} type="button" role="tab" aria-selected={active} onClick={() => setHomeTab(id)} className={`h-9 rounded-[17px] text-[15px] whitespace-nowrap cursor-pointer relative before:absolute before:-inset-y-1 before:left-0 before:right-0 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 ${active ? "font-semibold bg-[var(--brand)] text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)]" : "font-medium bg-transparent text-[var(--text-2)]"}`}>{label}</button>;
          })}
        </div>
        <div className="relative mt-[var(--space-3)]">
          <div ref={categoryRailRef} aria-label="Quick categories" data-category-row="true" className="flex items-center gap-[var(--space-2)] overflow-x-auto no-scrollbar pl-[var(--space-4)] pr-[var(--space-4)]">
            {QUICK_CATEGORIES.slice(0, 4).map(({ id, label, Icon }) => <button key={id} type="button" onClick={() => handleQuickCategory(id)} className="h-9 shrink-0 px-[14px] rounded-[var(--radius-chip)] relative before:absolute before:-inset-y-1 before:left-0 before:right-0 before:content-[''] bg-[var(--surface)] border border-[var(--border)] inline-flex items-center gap-[6px] text-[14px] font-medium text-[var(--text)] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"><Icon size={16} strokeWidth={1.85} className="text-[var(--text)] shrink-0" aria-hidden="true" /><span>{label}</span></button>)}
          </div>
          {!categoryAtEnd ? <div aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-9 w-6 bg-gradient-to-r from-transparent to-[var(--bg)]" /> : null}
        </div>
      </section>

      {Object.keys(joinedCircles).filter((id) => joinedCircles[id]).length > 0 ? (
        <section aria-label="Your Circles" className="mt-[var(--space-4)] h-[112px] overflow-hidden pb-[var(--space-2)]">
          <div className="mx-[var(--space-4)] mb-[var(--space-2)] flex items-center justify-between h-6">
            <h2 className="text-[17px] font-semibold text-[var(--text)]">Your Circles</h2>
            <button type="button" onClick={() => setHomeTab("circles")} className="min-h-11 px-2 -mr-2 text-[14px] font-semibold text-[var(--tag)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2">See all</button>
          </div>
          <div className="flex gap-[var(--space-4)] overflow-x-auto no-scrollbar px-[var(--space-4)]">
            {circles.filter((c) => joinedCircles[c.id]).map((c) => <button key={c.id} type="button" onClick={() => navigateContext({ type: "circle", id: c.id })} className="flex w-16 flex-col items-center gap-[var(--space-1)] shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 rounded-full"><span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface)]">{c.coverImage ? <img src={c.coverImage} alt="" className="h-full w-full object-cover" /> : <span className="text-[18px] font-semibold text-[var(--tag)]">{(c.name || "C").charAt(0)}</span>}</span><span className="w-16 truncate text-[12px] leading-4 text-center text-[var(--text)]">{c.name}</span></button>)}
          </div>
        </section>
      ) : null}

      {publishNotice ? <p className="mx-[var(--space-4)] mt-[var(--space-4)] rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] px-[var(--space-4)] py-[var(--space-3)] text-[13px] font-medium text-[var(--tag)]" role="status">{publishNotice}</p> : null}
      {feedError ? <div role="alert" className="mx-[var(--space-4)] mt-[var(--space-4)] rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-[var(--space-4)] flex items-center justify-between gap-3"><p className="text-[13px] text-[var(--text)]">{feedError}</p><button type="button" onClick={() => void handleRetry()} className="min-h-[44px] px-[var(--space-4)] rounded-full bg-[var(--brand)] text-white text-[15px] font-semibold cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2">Retry</button></div> : null}
      {!communityFeedReady && communityPosts.length === 0 ? (
        <div className="mx-[var(--space-4)] mt-[var(--space-4)] space-y-3" aria-busy="true" aria-label="Loading posts">
          {[0, 1, 2].map((i) => <div key={i} className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-[var(--space-4)] space-y-3"><div className="w-20 h-6 rounded-full bg-[var(--pill-bg)] home-people-skeleton" /><div className="flex items-center gap-3"><div className="w-11 h-11 rounded-full bg-[var(--pill-bg)] home-people-skeleton" /><div className="space-y-1.5 flex-1"><div className="w-32 h-3.5 rounded-full bg-[var(--pill-bg)] home-people-skeleton" /><div className="w-44 h-3 rounded-full bg-[var(--pill-bg)] home-people-skeleton" /></div></div><div className="space-y-2 pt-1"><div className="w-full h-3.5 rounded-full bg-[var(--pill-bg)] home-people-skeleton" /><div className="w-3/4 h-3.5 rounded-full bg-[var(--pill-bg)] home-people-skeleton" /></div><div className="flex items-center gap-2 pt-1"><div className="w-16 h-9 rounded-full bg-[var(--pill-bg)] home-people-skeleton" /><div className="w-16 h-9 rounded-full bg-[var(--pill-bg)] home-people-skeleton" /></div></div>)}
        </div>
      ) : visiblePosts.length === 0 ? (
        <div className="mx-[var(--space-4)] mt-[var(--space-4)]"><EmptyState title={emptyCopy.title} reason={emptyCopy.reason} actionLabel={emptyCopy.actionLabel} onAction={emptyCopy.onAction} /></div>
      ) : (
        <div className="mt-[var(--space-4)] space-y-3">
          {visiblePosts.map((post) => <CommunityFeedCard key={post.id} post={post} />)}
          {seen < rankedPosts.length || communityFeedHasMore ? <button type="button" disabled={loadingMore} onClick={() => { const batch = rankedPosts.slice(Math.max(0, seen - 12), seen); const next: Record<string, number> = { ...sessionBias }; for (const post of batch) next[post.type] = (next[post.type] ?? 0) + 1; setSessionBias(next); if (seen >= rankedPosts.length && communityFeedHasMore) void handleLoadMore(); setSeen((value) => value + 12); }} className="mx-[var(--space-4)] w-[calc(100%-2*var(--space-4))] min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--border)] text-[15px] font-semibold text-[var(--tag)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2">{loadingMore ? "Loading..." : "Refresh feed"}</button> : null}
        </div>
      )}
    </div>
  );
}

export default HomePage;