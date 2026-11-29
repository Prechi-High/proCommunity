import { useMemo, useState } from "react";
import {
  ChevronRight,
  Droplets,
  Heart,
  MessageCircle,
  Search,
  Share2,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import { useUnmaskStore } from "@/store/useUnmaskStore";

const FILTERS = ["All", "Skincare", "Makeup", "Hair", "Body"] as const;
type Filter = (typeof FILTERS)[number];

export function CommunityPage() {
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");

  const questions = useUnmaskStore((s) => s.questions);
  const experiences = useUnmaskStore((s) => s.experiences);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const setSelectedQuestionId = useUnmaskStore((s) => s.setSelectedQuestionId);
  const setSelectedProductId = useUnmaskStore((s) => s.setSelectedProductId);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  const combinedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qRows = questions.map((item) => ({
      id: item.id,
      kind: "question" as const,
      author: item.author,
      title: item.title,
      productId: item.productId,
      productName: item.productName,
      productBrand: item.productBrand,
      productImage: item.productImage,
      chips: [item.skinType, item.context].filter(Boolean) as string[],
      answersCount: item.answers.length,
      previewAnswer: item.answers[0],
      helpful: item.helpful,
      createdAt: item.createdAt,
      category: item.category,
    }));

    const eRows = experiences.map((item) => ({
      id: item.id,
      kind: "experience" as const,
      author: item.author,
      title: item.title,
      productId: item.productId,
      productName: item.productName,
      productBrand: item.productBrand,
      productImage: item.productImage,
      chips: [item.skinType, item.duration, item.frequency].filter(Boolean) as string[],
      answersCount: 0,
      previewAnswer: undefined,
      helpful: item.helpful,
      createdAt: item.createdAt,
      category: item.category,
    }));

    return [...qRows, ...eRows].filter((row) => {
      if (filter !== "All" && row.category !== filter) return false;
      if (!q) return true;
      return `${row.title} ${row.productName || ""} ${row.productBrand || ""} ${row.author}`
        .toLowerCase()
        .includes(q);
    });
  }, [questions, experiences, filter, search]);

  const iconFor = (f: Filter) => {
    if (f === "Skincare") return <Droplets size={15} />;
    if (f === "Makeup") return <Sparkles size={15} />;
    if (f === "Body") return <Sun size={15} />;
    return <Users size={15} />;
  };

  return (
    <div
      className={`min-h-screen px-5 pt-4 pb-32 space-y-4 ${
        dark ? "bg-[#0B0909] text-[#FFF8F4]" : "bg-[#FEF4F2] text-[#241329]"
      }`}
    >
      {/* Community Hero Header */}
      <div className="flex items-center gap-3.5 pt-1">
        <div className="w-16 h-16 rounded-[22px] bg-[#F9DDE3] text-[#6E183C] flex items-center justify-center shrink-0">
          <Users size={34} />
        </div>
        <div className="space-y-0.5">
          <h1 className="text-3xl font-bold tracking-tight">
            The Community <span className="text-[#F07A62]">✦</span>
          </h1>
          <p className={`text-sm leading-snug ${dark ? "text-white/70" : "text-[#5D5360]"}`}>
            Ask, share and get real answers from Unmaskers who actually use the products.
          </p>
        </div>
      </div>

      {/* Search */}
      <div
        className={`flex items-center gap-2.5 px-4 h-12 rounded-[18px] border ${
          dark ? "bg-white/10 border-white/15" : "bg-[#FFFDFC] border-[#D9D0D1]"
        }`}
      >
        <Search size={19} className="opacity-70" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search questions, products or topics"
          className="flex-1 bg-transparent text-sm outline-none"
        />
      </div>

      {/* Category Filter Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar py-0.5">
        {FILTERS.map((f) => {
          const active = filter === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`h-10 px-4 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer border transition ${
                active
                  ? "bg-[#71154A] text-white border-[#71154A]"
                  : dark
                    ? "bg-white/10 border-white/15 text-white"
                    : "bg-[#FFFDFC] border-[#D9D0D1] text-[#241329]"
              }`}
            >
              {iconFor(f)}
              {f}
            </button>
          );
        })}
      </div>

      {/* Ask the Community CTA Banner */}
      <button
        type="button"
        onClick={() => openAskModal()}
        className="w-full rounded-[25px] p-4 bg-[#A62B72] hover:bg-[#932464] text-white flex items-center gap-3.5 text-left cursor-pointer transition shadow-md"
      >
        <div className="w-13 h-13 rounded-full bg-[#F8B9CF] text-[#6B1644] flex items-center justify-center text-2xl font-bold shrink-0">
          ?
        </div>
        <div className="flex-1">
          <p className="font-bold text-lg leading-tight">Ask the community</p>
          <p className="text-xs text-white/90 mt-0.5">
            Have a product question, concern or experience to share?
          </p>
        </div>
        <div className="w-10 h-10 rounded-full bg-[#FFF1F5] text-[#6B1644] flex items-center justify-center font-bold text-lg shrink-0">
          →
        </div>
      </button>

      {/* Feed Rows */}
      <div className="space-y-3.5">
        {combinedRows.map((row) => (
          <div
            key={`${row.kind}-${row.id}`}
            onClick={() => {
              if (row.kind === "question") setSelectedQuestionId(row.id);
              else if (row.productId) setSelectedProductId(row.productId);
            }}
            className={`rounded-[26px] p-4 border space-y-3 cursor-pointer transition hover:shadow-md ${
              dark
                ? "bg-[#151211] border-white/10"
                : "bg-[#FFFBFA] border-[#E7DCDD]"
            }`}
          >
            <div className="flex gap-3">
              {row.productImage ? (
                <img
                  src={row.productImage}
                  alt={row.productName || row.title}
                  className="w-24 h-28 rounded-[16px] object-cover shrink-0 bg-[#F6E7EE]"
                />
              ) : null}
              <div className="flex-1 min-w-0 space-y-2">
                <h3 className="font-bold text-[17px] leading-snug">{row.title}</h3>
                <p className="text-xs opacity-70">
                  <span className="font-semibold opacity-100">{row.author}</span> · {row.createdAt}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {row.chips.map((chip) => (
                    <span
                      key={chip}
                      className="px-2.5 py-1 rounded-full bg-[#F6E8F1] text-[#6E3058] text-[11px] font-medium"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
                {row.kind === "question" ? (
                  <p className="text-xs font-semibold opacity-80">
                    {row.answersCount} answers
                  </p>
                ) : null}
              </div>
            </div>

            {row.previewAnswer ? (
              <div
                className={`rounded-2xl p-3 text-xs space-y-1 ${
                  dark ? "bg-white/5" : "bg-[#FDECEF]"
                }`}
              >
                <p className="font-semibold">
                  {row.previewAnswer.author} · {row.previewAnswer.createdAt}
                </p>
                <p className="opacity-85 line-clamp-2 leading-relaxed">
                  {row.previewAnswer.body}
                </p>
              </div>
            ) : null}

            <div className="flex items-center gap-2 pt-0.5">
              <span className="px-3.5 py-2 rounded-full bg-[#6E1848] text-white text-xs font-semibold inline-flex items-center gap-1.5">
                <MessageCircle size={14} />
                {row.kind === "question" ? "Answer" : "View product"}
              </span>
              {row.kind === "question" ? (
                <span className="px-3.5 py-2 rounded-full border border-current/25 text-xs font-semibold inline-flex items-center gap-1">
                  View thread <ChevronRight size={13} />
                </span>
              ) : null}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (navigator.share) {
                    void navigator.share({ title: row.title, text: row.title });
                  }
                }}
                className="px-2 py-1 text-xs font-medium inline-flex items-center gap-1 opacity-75 cursor-pointer"
              >
                <Share2 size={14} /> Share
              </button>
              <div className="flex-1" />
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E15B6A]">
                <Heart size={15} /> {row.helpful}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
