import { useEffect, useState } from "react";
import {
  Bookmark,
  ChevronRight,
  Clock,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { CATALOG_PRODUCTS, CATEGORY_CARDS } from "@/data/mockData";
import { searchProducts } from "@/services/catalogService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Product } from "@/types/unmask";

const DISCOVER_FILTERS = [
  "Trending",
  "Most Reviewed",
  "By Skin Type",
  "🇳🇬 New in Nigeria",
] as const;

export function SearchPage() {
  const [draft, setDraft] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [results, setResults] = useState<Product[]>(CATALOG_PRODUCTS);
  const [loading, setLoading] = useState(false);
  const [activeDiscoverFilter, setActiveDiscoverFilter] = useState<string>("Trending");

  const searchHistory = useUnmaskStore((s) => s.searchHistory);
  const addSearchHistory = useUnmaskStore((s) => s.addSearchHistory);
  const clearSearchHistory = useUnmaskStore((s) => s.clearSearchHistory);
  const setSelectedProductId = useUnmaskStore((s) => s.setSelectedProductId);
  const experiences = useUnmaskStore((s) => s.experiences);
  const questions = useUnmaskStore((s) => s.questions);
  const savedProducts = useUnmaskStore((s) => s.savedProducts);
  const toggleSaveProduct = useUnmaskStore((s) => s.toggleSaveProduct);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  useEffect(() => {
    let mounted = true;
    if (!activeQuery.trim()) {
      setResults(CATALOG_PRODUCTS);
      return;
    }
    setLoading(true);
    void searchProducts(activeQuery).then((items) => {
      if (mounted) {
        setResults(items);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [activeQuery]);

  const runSearch = (q: string) => {
    const clean = q.trim();
    setDraft(clean);
    setActiveQuery(clean);
    if (clean) addSearchHistory(clean);
  };

  const hero = results[0];

  return (
    <div
      className={`min-h-screen px-5 pt-4 pb-32 space-y-6 ${
        dark ? "bg-[#0B0909] text-[#FFF8F4]" : "bg-[#FEF4F2] text-[#17101A]"
      }`}
    >
      {/* Discovery Hero */}
      {!activeQuery ? (
        <>
          <div className="space-y-1.5 pt-1">
            <p className="text-[11px] font-bold tracking-[0.18em] text-[#80636D] uppercase">
              Product Discovery
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Understand products before you buy.
            </h1>
            <p className={`text-[15px] ${dark ? "text-white/70" : "text-[#6A6269]"}`}>
              Real experiences. Real routines. Real context.
            </p>
          </div>
        </>
      ) : null}

      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(draft);
        }}
        className={`flex items-center gap-3 px-4 h-14 rounded-full border shadow-sm ${
          dark
            ? "bg-white/10 border-white/15 text-white"
            : "bg-[#FFFDFC] border-[#D9CDCF] text-[#241329]"
        }`}
      >
        <Search size={20} className="shrink-0 opacity-70" />
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Search products, brands, or experiences"
          className="flex-1 bg-transparent text-[15px] outline-none"
        />
        {draft || activeQuery ? (
          <button
            type="button"
            onClick={() => {
              setDraft("");
              setActiveQuery("");
            }}
            className="w-7 h-7 rounded-full bg-black/10 flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        ) : null}
        <button
          type="submit"
          className="px-4 py-2 rounded-full bg-[#3D0F15] text-white text-xs font-semibold cursor-pointer"
        >
          Search
        </button>
      </form>

      {!activeQuery ? (
        <>
          {/* Recent Searches */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Recent searches</h2>
              {searchHistory.length ? (
                <button
                  type="button"
                  onClick={clearSearchHistory}
                  className="text-xs font-semibold text-[#B46A4D] cursor-pointer"
                >
                  Clear all
                </button>
              ) : null}
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {searchHistory.length ? (
                searchHistory.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => runSearch(item)}
                    className={`px-3.5 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      dark ? "bg-white/10 text-white" : "bg-[#F6ECE7] text-[#332833]"
                    }`}
                  >
                    <Clock size={13} />
                    {item}
                  </button>
                ))
              ) : (
                <p className="text-xs opacity-65">Your recent searches will appear here.</p>
              )}
            </div>
          </section>

          {/* Explore by Category */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold">Explore by category</h2>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {CATEGORY_CARDS.map((cat) => (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => runSearch(cat.label)}
                  className={`w-[122px] shrink-0 rounded-[18px] overflow-hidden cursor-pointer transition-transform hover:scale-[1.02] ${
                    dark ? "bg-white/10" : "bg-[#F5E7E1]"
                  }`}
                >
                  <img
                    src={cat.image}
                    alt={cat.label}
                    className="w-full h-[90px] object-cover"
                  />
                  <div className="py-2.5 px-2 text-center text-xs font-semibold">
                    {cat.label}
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Discover Products */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold">Discover products</h2>
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {DISCOVER_FILTERS.map((label) => {
                const active = activeDiscoverFilter === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setActiveDiscoverFilter(label)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                      active
                        ? "bg-[#2B2628] text-white border-[#2B2628]"
                        : dark
                          ? "bg-white/5 border-white/15 text-white/80"
                          : "bg-[#FFFDFC] border-[#D7CDCF] text-[#3C2E38]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {CATALOG_PRODUCTS.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProductId(p.id)}
                  className={`rounded-[22px] overflow-hidden text-left border cursor-pointer transition hover:shadow-md ${
                    dark ? "bg-[#171312] border-white/10" : "bg-[#F2E7E2] border-[#E6DAD7]"
                  }`}
                >
                  <div className="relative h-44">
                    <img
                      src={p.heroImageUrl}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute left-3 top-3 px-2.5 py-1 rounded-full bg-[#F8D5C9] text-[#6C2D31] text-[10px] font-semibold">
                      {idx === 0 ? "Most Shared" : "Highly Reviewed"}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1">
                    <p className="font-bold text-[15px] leading-snug">{p.name}</p>
                    <p className="text-xs opacity-70">
                      {p.brand} · ★ {p.rating.toFixed(1)} ({p.ratingCount.toLocaleString()})
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </>
      ) : (
        /* Search Results Mode */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">Results for “{activeQuery}”</h2>
              <p className="text-xs opacity-70">
                {loading
                  ? "Searching product intelligence…"
                  : `${results.length} product matches · Real community experiences`}
              </p>
            </div>
          </div>

          {hero ? (
            <div
              onClick={() => setSelectedProductId(hero.id)}
              className={`rounded-[24px] p-3 border flex flex-col sm:flex-row gap-4 cursor-pointer transition hover:shadow-md ${
                dark ? "bg-[#151211] border-white/10" : "bg-[#FFFDFC] border-[#E6DAD7]"
              }`}
            >
              <img
                src={hero.heroImageUrl}
                alt={hero.name}
                className="w-full sm:w-44 h-52 sm:h-auto rounded-[18px] object-cover shrink-0"
              />
              <div className="flex-1 space-y-2.5 py-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold opacity-80">
                  <span>{hero.brand}</span>
                  <ShieldCheck size={15} className="text-[#687C43]" />
                </div>
                <h3 className="text-xl font-bold leading-snug">{hero.name}</h3>
                <p className="text-xs leading-relaxed opacity-80 line-clamp-3">
                  {hero.description}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  <span className="px-2.5 py-1 rounded-full bg-[#EAF0D7] text-[#475426] text-[11px] font-medium">
                    {hero.category}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#F7D9CB] text-[#704132] text-[11px] font-medium">
                    Community reviewed
                  </span>
                </div>

                <div className="rounded-2xl p-2.5 bg-[#EFF2DC] text-[#26331A] flex items-center gap-2.5">
                  <Users size={18} className="text-[#4B5D28]" />
                  <div>
                    <p className="text-[10px] font-medium text-[#46512E]">
                      Community context
                    </p>
                    <p className="text-xs font-bold">
                      {experiences.filter((e) => e.productId === hero.id).length || 12} real experiences ·{" "}
                      {questions.filter((q) => q.productId === hero.id).length} questions
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-bold">
                    ★ {hero.rating.toFixed(1)} / 5 ({hero.ratingCount.toLocaleString()})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSaveProduct(hero.id);
                      }}
                      className="p-1.5 cursor-pointer"
                    >
                      <Bookmark
                        size={18}
                        className={
                          savedProducts.includes(hero.id)
                            ? "fill-[#FF6B9D] text-[#FF6B9D]"
                            : ""
                        }
                      />
                    </button>
                    <ChevronRight size={18} />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl p-8 text-center border border-dashed border-[#D9CDCF]">
              <p className="font-bold text-base">No product match yet.</p>
              <p className="text-sm opacity-70 mt-1">
                Try searching CeraVe, Niacinamide, Sunroom, Dew Days, or COSRX.
              </p>
            </div>
          )}

          {results.slice(1).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProductId(p.id)}
              className={`w-full rounded-[20px] p-3 border flex items-center gap-3 text-left cursor-pointer ${
                dark ? "bg-[#151211] border-white/10" : "bg-[#FFF9F7] border-[#E7DAD7]"
              }`}
            >
              <img
                src={p.heroImageUrl}
                alt={p.name}
                className="w-20 h-20 rounded-[14px] object-cover shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="font-bold text-[15px] truncate">{p.name}</p>
                <p className="text-xs opacity-70">
                  {p.brand} · {p.category}
                </p>
                <p className="text-xs font-medium text-[#7A4B00] mt-1">
                  ★ {p.rating.toFixed(1)} ({p.ratingCount.toLocaleString()})
                </p>
              </div>
              <ChevronRight size={18} className="opacity-60" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
