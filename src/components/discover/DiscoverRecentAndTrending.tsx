import { Clock, TrendingUp, Hash, X } from "lucide-react";
import { TRENDING_SEARCH_TOPICS, type TrendingTopicItem } from "@/data/runtimeData";

interface DiscoverRecentAndTrendingProps {
  searchHistory: string[];
  onSelectQuery: (q: string) => void;
  onRemoveHistoryItem: (q: string) => void;
  onClearHistory: () => void;
  onSelectTrending: (item: TrendingTopicItem) => void;
}

export function DiscoverRecentAndTrending({
  searchHistory,
  onSelectQuery,
  onRemoveHistoryItem,
  onClearHistory,
  onSelectTrending,
}: DiscoverRecentAndTrendingProps) {
  return (
    <div className="space-y-6 pt-2">
      {/* Recent Searches */}
      {searchHistory.length > 0 ? (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#6B6B6B] dark:text-[#A8A1A2]">
              Recent searches
            </h2>
            <button
              type="button"
              onClick={onClearHistory}
              className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer"
            >
              Clear all
            </button>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] rounded-[18px] divide-y divide-[#E8E7E5] dark:divide-[#261C1F] overflow-hidden">
            {searchHistory.map((item) => (
              <div
                key={item}
                className="flex items-center justify-between px-4 py-3 hover:bg-[#F9F8F7] dark:hover:bg-[#181013] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectQuery(item)}
                  className="flex-1 flex items-center gap-3 text-left cursor-pointer min-w-0 pr-2"
                >
                  <Clock size={16} className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0" />
                  <span className="text-[14px] font-medium text-[#111111] dark:text-[#F5F3F2] truncate">
                    {item}
                  </span>
                </button>

                <button
                  type="button"
                  aria-label={`Remove ${item} from history`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveHistoryItem(item);
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                >
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Trending Section */}
      <section className="space-y-2.5">
        <div className="px-1 flex items-center gap-2">
          <TrendingUp size={15} className="text-[#690719] dark:text-[#D1687A]" />
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#6B6B6B] dark:text-[#A8A1A2]">
            Trending
          </h2>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] rounded-[18px] divide-y divide-[#E8E7E5] dark:divide-[#261C1F] overflow-hidden">
          {TRENDING_SEARCH_TOPICS.map((item: TrendingTopicItem) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTrending(item)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#F9F8F7] dark:hover:bg-[#181013] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 pr-2">
                <span className="w-8 h-8 rounded-full bg-[#F5EEF0] dark:bg-[#231519] text-[#690719] dark:text-[#D1687A] flex items-center justify-center shrink-0">
                  <Hash size={15} />
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {item.label}
                  </p>
                  {item.subtitle ? (
                    <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                      {item.subtitle}
                    </p>
                  ) : null}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
