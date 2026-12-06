import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Flag,
  SearchX,
  Sparkles,
  Store,
  UserCheck,
  Users,
  Video,
} from "lucide-react";
import { ActivityChart } from "@/admin/components/ActivityChart";
import { SummaryCards } from "@/admin/components/SummaryCards";
import {
  ACTIVE_CAMPAIGNS,
  NEEDS_REVIEW_ITEMS,
  RECENT_ACTIVITY,
  TOP_CREATORS,
} from "@/admin/data/runtimeAdminConfig";
import { useAdminStore } from "@/admin/store/useAdminStore";
import {
  groupModerationReports,
  useModerationStore,
} from "@/store/useModerationStore";
import type {
  ActiveCampaignItem,
  NeedsReviewItem,
  RecentActivityItem,
} from "@/admin/types";

const REVIEW_ICONS: Record<NeedsReviewItem["id"], typeof Flag> = {
  "flagged-content": Flag,
  "creator-applications": UserCheck,
  "brand-approvals": Store,
};

const ACTIVITY_ICONS: Record<RecentActivityItem["category"], typeof Sparkles> = {
  content: Video,
  creator: Sparkles,
  brand: Store,
  report: AlertTriangle,
  user: Users,
};

type ReviewStatusLabel = "Flagged" | "Pending";

function getReviewStatusBadgeStyle(status: ReviewStatusLabel): string {
  if (status === "Flagged") {
    return "bg-[#2B1016] border-[#690719] text-[#FCA5A5]";
  }
  return "bg-[#271E12] border-[#59421D] text-[#E9C46A]";
}

function getCampaignBadgeStyle(status: ActiveCampaignItem["status"]): string {
  switch (status) {
    case "Live":
      return "bg-[#12261C] text-[#86EFAC] border-[#1F4D36]";
    case "Ending soon":
      return "bg-[#271E12] text-[#E9C46A] border-[#59421D]";
    case "Scheduled":
      return "bg-[#1B1316] text-[#A8A1A2] border-[#261C1F]";
  }
}

export function OverviewPage() {
  const setActiveSection = useAdminStore((s) => s.setActiveSection);
  const searchQuery = useAdminStore((s) => s.searchQuery);
  const setSearchQuery = useAdminStore((s) => s.setSearchQuery);
  const moderationReports = useModerationStore((s) => s.reports);
  const moderationCreators = useModerationStore((s) => s.creators);
  const openCreatorPanel = useModerationStore((s) => s.openCreatorPanel);

  const openFlaggedCount = useMemo(
    () =>
      groupModerationReports(moderationReports).filter(
        (g) => g.status === "Open",
      ).length,
    [moderationReports],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCreators = useMemo(() => {
    if (!normalizedQuery) return TOP_CREATORS;
    return TOP_CREATORS.filter(
      (c) =>
        c.name.toLowerCase().includes(normalizedQuery) ||
        c.handle.toLowerCase().includes(normalizedQuery) ||
        c.specialty.toLowerCase().includes(normalizedQuery),
    );
  }, [normalizedQuery]);

  const filteredCampaigns = useMemo(() => {
    if (!normalizedQuery) return ACTIVE_CAMPAIGNS;
    return ACTIVE_CAMPAIGNS.filter(
      (c) =>
        c.brandName.toLowerCase().includes(normalizedQuery) ||
        c.campaignTitle.toLowerCase().includes(normalizedQuery) ||
        c.status.toLowerCase().includes(normalizedQuery),
    );
  }, [normalizedQuery]);

  const filteredActivity = useMemo(() => {
    if (!normalizedQuery) return RECENT_ACTIVITY;
    return RECENT_ACTIVITY.filter(
      (item) =>
        item.actor.toLowerCase().includes(normalizedQuery) ||
        item.action.toLowerCase().includes(normalizedQuery) ||
        item.target.toLowerCase().includes(normalizedQuery),
    );
  }, [normalizedQuery]);

  const getQueueFilterChip = (item: NeedsReviewItem): string | undefined => {
    if (item.id === "flagged-content") return "Flagged content (14)";
    if (item.id === "creator-applications") return "Pending applications (9)";
    if (item.id === "brand-approvals") return "Pending approvals (4)";
    return undefined;
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-[12px] font-semibold text-[#D1687A]">
            Unmask Admin
          </p>
          <h1 className="text-[18px] font-semibold tracking-tight text-[#F5F3F2] mt-0.5">
            Overview
          </h1>
          <p className="text-[12px] text-[#A8A1A2] mt-0.5">
            Updated 5 min ago
          </p>
          <p className="text-[12.5px] text-[#A8A1A2] mt-0.5">
            See what needs a review, how the community is growing, and what is live today.
          </p>
        </div>

        {normalizedQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="text-[12px] font-semibold text-[#D1687A] hover:underline self-start sm:self-auto cursor-pointer"
          >
            Clear filter "{searchQuery}"
          </button>
        ) : null}
      </div>

      {/* 1. Needs review */}
      <section aria-label="Needs review" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold tracking-tight text-[#F5F3F2]">
            Needs review
          </h2>
          <span className="text-[12px] font-semibold text-[#D1687A]">
            Approval queues
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {NEEDS_REVIEW_ITEMS.map((item) => {
            const Icon = REVIEW_ICONS[item.id];
            const isFlagged = item.id === "flagged-content";
            const statusLabel: ReviewStatusLabel = isFlagged
              ? "Flagged"
              : "Pending";
            const count = isFlagged ? openFlaggedCount : item.count;

            return (
              <div
                key={item.id}
                className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 min-h-[42px]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 border bg-[#1B1316] text-[#D1687A] border-[#261C1F]">
                        <Icon size={17} strokeWidth={1.9} />
                      </span>
                      <h3 className="text-[14.5px] font-semibold text-[#F5F3F2] leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[12px] font-semibold tabular-nums whitespace-nowrap shrink-0 ${getReviewStatusBadgeStyle(
                        statusLabel,
                      )}`}
                    >
                      {statusLabel} · {count}
                    </span>
                  </div>

                  <p className="text-[12.5px] text-[#A8A1A2] leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setActiveSection(item.targetSection, {
                      queueHint: item.queueHint,
                      filterChip: getQueueFilterChip(item),
                    })
                  }
                  className="w-full min-h-[44px] px-4 rounded-[12px] bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight size={14} strokeWidth={2.2} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Four summary cards */}
      <SummaryCards />

      {/* Main Column + Right Column Activity Feed — matches HomePage grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] gap-8 items-start pt-1">
        {/* Primary Column (3, 4, 5) */}
        <div className="space-y-4 min-w-0">
          {/* 3. Main activity chart */}
          <ActivityChart />

          {/* 4. Top creators grid */}
          <section className="rounded-[20px] bg-[#120C0E] border border-[#261C1F] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <div>
                <p className="text-[12px] font-semibold text-[#D1687A]">
                  Community voices
                </p>
                <h2 className="text-[16px] font-bold tracking-tight text-[#F5F3F2] mt-0.5">
                  Top creators
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection("creators")}
                className="min-h-[44px] px-2 -mr-2 text-[12.5px] font-semibold text-[#D1687A] hover:underline inline-flex items-center cursor-pointer whitespace-nowrap"
              >
                See all
              </button>
            </div>

            {filteredCreators.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredCreators.map((creator) => (
                  <button
                    key={creator.id}
                    type="button"
                    onClick={() => {
                      if (moderationCreators[creator.id]) {
                        openCreatorPanel(creator.id, "activity");
                      }
                      setActiveSection("creators");
                    }}
                    className="p-3.5 rounded-[14px] bg-[#1B1316] hover:border-[#3A2B30] border border-[#261C1F] text-left transition-colors cursor-pointer flex flex-col gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={creator.avatar}
                        alt={creator.name}
                        className="w-10 h-10 rounded-full object-cover border border-[#261C1F] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold text-[#F5F3F2] truncate">
                          {creator.name}
                        </p>
                        <p className="text-[11.5px] text-[#A8A1A2] truncate">
                          {creator.handle}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#261C1F]">
                      <div>
                        <p className="text-[11px] text-[#A8A1A2]">Followers</p>
                        <p className="text-[13.5px] font-semibold text-[#F5F3F2] tabular-nums">
                          {creator.followers}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#A8A1A2]">Engagement</p>
                        <p className="text-[13.5px] font-semibold text-[#D1687A] tabular-nums">
                          {creator.engagementRate}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-10 flex flex-col items-center text-center">
                <div className="w-10 h-10 rounded-full bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#A8A1A2] mb-2">
                  <SearchX size={18} />
                </div>
                <p className="text-[14px] font-semibold text-[#F5F3F2]">
                  No matching creators
                </p>
                <p className="text-[12px] text-[#A8A1A2] mt-0.5">
                  No creators match your current search filter.
                </p>
              </div>
            )}
          </section>

          {/* 5. Active campaigns list */}
          <section className="rounded-[20px] bg-[#120C0E] border border-[#261C1F] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <div>
                <p className="text-[12px] font-semibold text-[#D1687A]">
                  Brand Spotlights
                </p>
                <h2 className="text-[16px] font-bold tracking-tight text-[#F5F3F2] mt-0.5">
                  Active campaigns
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection("brands")}
                className="min-h-[44px] px-2 -mr-2 text-[12.5px] font-semibold text-[#D1687A] hover:underline inline-flex items-center cursor-pointer whitespace-nowrap"
              >
                See all
              </button>
            </div>

            {filteredCampaigns.length > 0 ? (
              <div className="divide-y divide-[#261C1F]">
                {filteredCampaigns.map((campaign) => (
                  <div
                    key={campaign.id}
                    className="py-3 px-2 -mx-2 rounded-[12px] first:pt-1.5 last:pb-1.5 hover:bg-[#1B1316] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[12px] font-semibold text-[#D1687A]">
                          {campaign.brandName}
                        </span>
                        <span className="text-[12px] text-[#8E8788]">·</span>
                        <span className="text-[12px] text-[#A8A1A2]">
                          {campaign.participantsLabel}
                        </span>
                      </div>
                      <p className="text-[13.5px] font-semibold text-[#F5F3F2] mt-0.5 truncate">
                        {campaign.campaignTitle}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[11.5px] font-semibold whitespace-nowrap ${getCampaignBadgeStyle(
                          campaign.status,
                        )}`}
                      >
                        {campaign.status}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-[#A8A1A2] whitespace-nowrap tabular-nums">
                        <Calendar size={13} className="text-[#8E8788]" />
                        {campaign.endDate}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 flex flex-col items-center text-center">
                <div className="w-10 h-10 rounded-full bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#A8A1A2] mb-2">
                  <SearchX size={18} />
                </div>
                <p className="text-[14px] font-semibold text-[#F5F3F2]">
                  No matching campaigns
                </p>
                <p className="text-[12px] text-[#A8A1A2] mt-0.5">
                  Try clearing your search to view all active brand campaigns.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* 6. Recent activity feed (Right companion column on desktop, below on mobile) */}
        <aside
          aria-label="Recent activity"
          className="rounded-[20px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-3 lg:sticky lg:top-20"
        >
          <div>
            <p className="text-[12px] font-semibold text-[#D1687A]">
              Live Pulse
            </p>
            <h2 className="text-[15px] font-semibold text-[#F5F3F2] mt-0.5">
              Recent activity
            </h2>
          </div>

          {filteredActivity.length > 0 ? (
            <div className="space-y-3">
              {filteredActivity.map((item) => {
                const Icon = ACTIVITY_ICONS[item.category];
                const isReport = item.category === "report";
                return (
                  <div
                    key={item.id}
                    className="flex items-start gap-2.5 pb-3 last:pb-0 border-b last:border-b-0 border-[#261C1F]"
                  >
                    <span
                      className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 mt-0.5 border ${
                        isReport
                          ? "bg-[#2B1016] text-[#FCA5A5] border-[#690719]"
                          : "bg-[#1B1316] text-[#D1687A] border-[#261C1F]"
                      }`}
                    >
                      <Icon size={15} strokeWidth={1.9} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-[12.5px] text-[#A8A1A2] leading-snug">
                        <span className="font-semibold text-[#F5F3F2]">
                          {item.actor}
                        </span>{" "}
                        {item.action}{" "}
                        <span className="font-medium text-[#F5F3F2]">
                          {item.target}
                        </span>
                      </p>
                      <p className="text-[11px] font-medium text-[#8E8788] mt-1">
                        {item.timestamp}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-10 flex flex-col items-center text-center">
              <div className="w-10 h-10 rounded-full bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#A8A1A2] mb-2">
                <SearchX size={18} />
              </div>
              <p className="text-[14px] font-semibold text-[#F5F3F2]">
                No matching activity
              </p>
              <p className="text-[12px] text-[#A8A1A2] mt-0.5">
                Recent community events matching your search will appear here.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
