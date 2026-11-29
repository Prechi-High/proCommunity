import { useState } from "react";
import {
  Camera,
  ChevronRight,
  Clock,
  Lock,
  Plus,
  Search,
  Unlock,
} from "lucide-react";
import { CATALOG_PRODUCTS } from "@/data/mockData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function ProductsShelfPage() {
  const [tab, setTab] = useState<"I use" | "Following" | "Saved">("I use");
  const [search, setSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [milestoneLabel, setMilestoneLabel] = useState("Week 8");
  const [milestoneNote, setMilestoneNote] = useState("");

  const journeys = useUnmaskStore((s) => s.journeys);
  const followingProducts = useUnmaskStore((s) => s.followingProducts);
  const savedProducts = useUnmaskStore((s) => s.savedProducts);
  const setAddShelfModalOpen = useUnmaskStore((s) => s.setAddShelfModalOpen);
  const addJourneyMilestone = useUnmaskStore((s) => s.addJourneyMilestone);
  const toggleJourneyVisibility = useUnmaskStore((s) => s.toggleJourneyVisibility);
  const setSelectedProductId = useUnmaskStore((s) => s.setSelectedProductId);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  const filteredJourneys = journeys.filter((j) =>
    `${j.productName} ${j.brand}`.toLowerCase().includes(search.toLowerCase()),
  );

  const followedList = CATALOG_PRODUCTS.filter((p) =>
    followingProducts.includes(p.id),
  ).filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(search.toLowerCase()));

  const savedList = CATALOG_PRODUCTS.filter((p) =>
    savedProducts.includes(p.id),
  ).filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div
      className={`min-h-screen px-5 pt-4 pb-32 space-y-5 ${
        dark ? "bg-[#0B0909] text-[#FFF8F4]" : "bg-[#FDFAF7] text-[#1C1917]"
      }`}
    >
      {/* Hero Card */}
      <div
        className="rounded-[28px] p-6 space-y-4 border border-black/5"
        style={{
          background: dark
            ? "linear-gradient(135deg, #2A1520 0%, #1A1014 100%)"
            : "linear-gradient(135deg, #F4F1ED 0%, #FBFAF8 100%)",
        }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase">
          <Clock size={16} />
          <span>Your Own Product Journals</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight leading-tight">
          Start with one product.
        </h1>
        <p className={`text-sm leading-relaxed ${dark ? "text-white/75" : "text-[#5C534F]"}`}>
          Document the starting point. Add context. Update it as it changes.
          Share when it can help someone else.
        </p>

        <button
          type="button"
          onClick={() => setAddShelfModalOpen(true)}
          className="w-full sm:w-auto px-5 py-3 rounded-[20px] font-semibold text-sm text-[#1C1917] bg-[#F0CF69] hover:bg-[#e7c152] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus size={17} />
          Start with one product
        </button>

        <div className="flex items-center gap-5 text-xs opacity-75 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <Camera size={14} /> Photos over time
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock size={14} /> Private by default
          </span>
        </div>
      </div>

      {/* Search */}
      <div
        className={`flex items-center gap-2.5 px-4 h-12 rounded-[18px] border ${
          dark ? "bg-white/10 border-white/15" : "bg-white border-[#E8E2DF]"
        }`}
      >
        <Search size={18} className="opacity-60" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Find a product on your shelf"
          className="flex-1 bg-transparent text-sm outline-none"
        />
      </div>

      {/* Filter Chips */}
      <div className="flex gap-2">
        {(["I use", "Following", "Saved"] as const).map((t) => {
          const active = tab === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition ${
                active
                  ? "bg-[#3D0F15] text-white"
                  : dark
                    ? "bg-white/10 text-white/75"
                    : "bg-[#F3ECEF] text-[#3D0F15]"
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === "I use" ? (
        <div className="space-y-4">
          {filteredJourneys.map((j) => (
            <div
              key={j.id}
              className={`rounded-[24px] p-4 border space-y-4 ${
                dark ? "bg-[#151211] border-white/10" : "bg-[#F6F3F1] border-[#E8E2DF]"
              }`}
            >
              <div className="flex gap-3.5 items-center">
                <img
                  src={j.image}
                  alt={j.productName}
                  onClick={() => setSelectedProductId(j.productId)}
                  className="w-24 h-24 rounded-[18px] object-cover shrink-0 cursor-pointer"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#70323E]">
                    Currently using · {j.usageDuration}
                  </p>
                  <h3
                    onClick={() => setSelectedProductId(j.productId)}
                    className="font-bold text-lg leading-snug cursor-pointer"
                  >
                    {j.productName}
                  </h3>
                  <p className="text-xs opacity-75">
                    {j.frequency} · {j.note}
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleJourneyVisibility(j.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold opacity-80 hover:opacity-100 cursor-pointer pt-0.5"
                  >
                    {j.visibility === "public" ? (
                      <>
                        <Unlock size={12} /> Shared timeline · Ownership verified
                      </>
                    ) : (
                      <>
                        <Lock size={12} /> Private · just for you
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Milestones */}
              <div className="space-y-2 pl-2 border-l-2 border-[#70323E]/30">
                {j.milestones.map((m) => (
                  <div key={m.id} className="pl-3 text-xs space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#70323E]">{m.label}</span>
                      <span className="opacity-60">{m.date}</span>
                      <span className="px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-[10px]">
                        {m.status}
                      </span>
                    </div>
                    <p className="opacity-85">{m.note}</p>
                  </div>
                ))}
              </div>

              {updatingId === j.id ? (
                <div className="space-y-2.5 pt-2 border-t border-black/10 dark:border-white/10">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={milestoneLabel}
                      onChange={(e) => setMilestoneLabel(e.target.value)}
                      placeholder="Week 8"
                      className={`w-28 rounded-xl px-3 py-2 text-xs border ${
                        dark ? "bg-white/10 border-white/15" : "bg-white border-[#E8E2DF]"
                      }`}
                    />
                    <input
                      type="text"
                      value={milestoneNote}
                      onChange={(e) => setMilestoneNote(e.target.value)}
                      placeholder="What changed?"
                      className={`flex-1 rounded-xl px-3 py-2 text-xs border ${
                        dark ? "bg-white/10 border-white/15" : "bg-white border-[#E8E2DF]"
                      }`}
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!milestoneNote.trim()) return;
                        addJourneyMilestone(j.id, milestoneLabel, milestoneNote.trim(), "Updated");
                        setMilestoneNote("");
                        setUpdatingId(null);
                      }}
                      className="flex-1 py-2.5 rounded-xl bg-[#3D0F15] text-white text-xs font-semibold cursor-pointer"
                    >
                      Save update
                    </button>
                    <button
                      type="button"
                      onClick={() => setUpdatingId(null)}
                      className="px-4 py-2.5 rounded-xl border border-current/20 text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setUpdatingId(j.id)}
                  className="w-full py-2.5 rounded-2xl bg-[#3D0F15] text-white text-xs font-semibold cursor-pointer"
                >
                  Add an update
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {(tab === "Following" ? followedList : savedList).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProductId(p.id)}
              className={`w-full rounded-[22px] p-3.5 border flex items-center gap-3.5 text-left cursor-pointer ${
                dark ? "bg-[#151211] border-white/10" : "bg-white border-[#E8E2DF]"
              }`}
            >
              <img
                src={p.heroImageUrl}
                alt={p.name}
                className="w-16 h-16 rounded-2xl object-cover shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold uppercase text-[#70323E]">
                  {tab}
                </p>
                <p className="font-bold text-base truncate">{p.name}</p>
                <p className="text-xs opacity-70">{p.brand}</p>
              </div>
              <ChevronRight size={18} className="opacity-60" />
            </button>
          ))}
          {(tab === "Following" ? followedList : savedList).length === 0 ? (
            <p className="text-sm opacity-70 py-8 text-center">
              Nothing in {tab} yet. Explore products in Search to add some!
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
