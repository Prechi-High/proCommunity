import { useState } from "react";
import {
  ChevronRight,
  Moon,
  Package,
  Play,
  Share2,
  Sparkles,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";
import { CATALOG_PRODUCTS } from "@/data/mockData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

const COVER =
  "https://images.unsplash.com/photo-1616394584738-fc6e612125bb?auto=format&fit=crop&w=1200&q=80";

export function YouPage() {
  const [tab, setTab] = useState<"unmask" | "products" | "saved">("unmask");
  const [editOpen, setEditOpen] = useState(false);

  const profile = useUnmaskStore((s) => s.profile);
  const updateProfile = useUnmaskStore((s) => s.updateProfile);
  const moments = useUnmaskStore((s) => s.moments);
  const journeys = useUnmaskStore((s) => s.journeys);
  const savedProducts = useUnmaskStore((s) => s.savedProducts);
  const savedMoments = useUnmaskStore((s) => s.savedMoments);
  const likedMoments = useUnmaskStore((s) => s.likedMoments);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const setSelectedProductId = useUnmaskStore((s) => s.setSelectedProductId);
  const themeMode = useUnmaskStore((s) => s.themeMode);
  const setThemeMode = useUnmaskStore((s) => s.setThemeMode);
  const dark = themeMode === "dark";

  const [nameDraft, setNameDraft] = useState(profile.displayName);
  const [handleDraft, setHandleDraft] = useState(profile.handle);
  const [bioDraft, setBioDraft] = useState(profile.bio);
  const [skinDraft, setSkinDraft] = useState(profile.skinType);

  const yourMoments = moments.filter((m) => m.isYours);
  const unmaskCount = yourMoments.length + journeys.length;
  const views = Math.max(1200, unmaskCount * 340);
  const likes =
    Object.values(likedMoments).filter(Boolean).length +
    yourMoments.reduce((acc, m) => acc + m.likes, 0) +
    54;

  const savedCatalogItems = CATALOG_PRODUCTS.filter((p) =>
    savedProducts.includes(p.id),
  );
  const savedPostItems = moments.filter((m) => savedMoments[m.id]);

  const tiles = [
    {
      label: "My Moments",
      count: yourMoments.length,
      image: yourMoments[0]?.media || COVER,
      Icon: Play,
      gradient: "linear-gradient(180deg, rgba(0,0,0,0.08) 25%, rgba(0,0,0,0.78) 100%)",
      onClick: () => setRoute("home"),
    },
    {
      label: "My Products",
      count: journeys.length,
      Icon: Package,
      gradient: "linear-gradient(135deg, #8A3A41 0%, #C94B8A 100%)",
      onClick: () => setRoute("products"),
    },
    {
      label: "Journeys",
      count: journeys.reduce((n, j) => n + j.milestones.length, 0),
      Icon: TrendingUp,
      gradient: "linear-gradient(135deg, #6B3048 0%, #8A3A41 100%)",
      onClick: () => setRoute("products"),
    },
  ];

  const handleSaveProfile = () => {
    updateProfile({
      displayName: nameDraft.trim() || profile.displayName,
      handle: handleDraft.trim().replace(/^@/, "") || profile.handle,
      bio: bioDraft.trim() || profile.bio,
      skinType: skinDraft,
    });
    setEditOpen(false);
  };

  return (
    <div
      className={`min-h-screen pb-32 ${
        dark ? "bg-[#0B0909] text-[#FFF8F4]" : "bg-[#FFF8F6] text-[#1C1917]"
      }`}
    >
      {/* Cover Image */}
      <div className="relative h-48 overflow-hidden">
        <img src={COVER} alt="Profile cover" className="w-full h-full object-cover" />
        <button
          type="button"
          onClick={() => setThemeMode(dark ? "light" : "dark")}
          className="absolute top-3 right-4 px-3.5 py-2 rounded-full bg-black/45 text-white text-xs font-semibold backdrop-blur-md inline-flex items-center gap-1.5 cursor-pointer"
        >
          {dark ? <Sun size={14} /> : <Moon size={14} />}
          {dark ? "Light theme" : "Night theme"}
        </button>
      </div>

      {/* Overlapping Profile Card */}
      <div className="px-4 -mt-12 relative z-10">
        <div
          className={`rounded-[26px] p-5 space-y-4 shadow-[0_8px_28px_rgba(61,15,21,0.1)] ${
            dark ? "bg-[#171312] border border-white/10" : "bg-white"
          }`}
        >
          <div className="flex items-start gap-3.5">
            <img
              src={profile.avatarUrl}
              alt={profile.displayName}
              className="w-18 h-18 rounded-full object-cover border-[3px] border-[#8A3A41] shrink-0"
            />
            <div className="flex-1 min-w-0 pt-1">
              <div className="flex items-center gap-1.5">
                <h1 className="text-xl font-bold truncate">{profile.displayName}</h1>
                <Sparkles size={15} className="text-[#8A3A41] shrink-0" />
              </div>
              <p className={`text-sm ${dark ? "text-white/65" : "text-[#746B66]"}`}>
                @{profile.handle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 text-center py-1">
            <div>
              <p className="text-lg font-bold">{unmaskCount}</p>
              <p className="text-[11px] opacity-65">Unmasks</p>
            </div>
            <div>
              <p className="text-lg font-bold">{(views / 1000).toFixed(1)}K</p>
              <p className="text-[11px] opacity-65">Views</p>
            </div>
            <div>
              <p className="text-lg font-bold">{likes}</p>
              <p className="text-[11px] opacity-65">Likes</p>
            </div>
          </div>

          <p className="text-sm leading-relaxed">{profile.bio}</p>
          <p className={`text-xs ${dark ? "text-white/65" : "text-[#746B66]"}`}>
            {profile.skinType} skin · {profile.location} · ⚡ {profile.sparksBalance} Sparks
          </p>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                setNameDraft(profile.displayName);
                setHandleDraft(profile.handle);
                setBioDraft(profile.bio);
                setSkinDraft(profile.skinType);
                setEditOpen(true);
              }}
              className="flex-1 py-2.5 rounded-full border border-[#E8C5D1] text-[#8A3A41] font-semibold text-sm cursor-pointer hover:bg-[#F6ECEF] transition"
            >
              Edit Profile
            </button>
            <button
              type="button"
              onClick={() => {
                if (navigator.share) {
                  void navigator.share({
                    title: `${profile.displayName} on Unmask`,
                    text: `@${profile.handle}`,
                  });
                }
              }}
              aria-label="Share profile"
              className="w-11 h-11 rounded-2xl border border-[#E8C5D1] text-[#8A3A41] flex items-center justify-center cursor-pointer"
            >
              <Share2 size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="px-4 mt-4">
        <div
          className={`p-1 rounded-full grid grid-cols-3 ${
            dark ? "bg-white/10" : "bg-[#F3ECEF]"
          }`}
        >
          {(
            [
              ["unmask", "My Unmask"],
              ["products", "Products"],
              ["saved", "Saved"],
            ] as const
          ).map(([id, label]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`py-2.5 rounded-full text-xs font-semibold cursor-pointer transition ${
                  active
                    ? "bg-[#8A3A41] text-white shadow-sm"
                    : dark
                      ? "text-white/75"
                      : "text-[#5C534F]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="px-4 pt-4">
        {tab === "unmask" ? (
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
            {tiles.map((tile) => (
              <button
                key={tile.label}
                type="button"
                onClick={tile.onClick}
                className="relative w-[144px] h-[204px] shrink-0 rounded-[20px] overflow-hidden text-left cursor-pointer group"
              >
                {tile.image ? (
                  <img
                    src={tile.image}
                    alt={tile.label}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : null}
                <div
                  className="absolute inset-0 p-3.5 flex flex-col justify-end text-white"
                  style={{ background: tile.gradient }}
                >
                  <tile.Icon size={20} />
                  <p className="font-bold text-sm mt-2">{tile.label}</p>
                  <p className="font-semibold text-2xl leading-tight">{tile.count}</p>
                </div>
              </button>
            ))}
          </div>
        ) : null}

        {tab === "products" ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setRoute("products")}
              className={`w-full rounded-[22px] p-4 flex items-center gap-3 text-left border cursor-pointer ${
                dark ? "bg-[#171312] border-white/10" : "bg-white border-[#E8E2DF]"
              }`}
            >
              <Package size={22} className="text-[#8A3A41]" />
              <div className="flex-1">
                <p className="font-semibold text-sm">Open My Products & Timelines</p>
                <p className="text-xs opacity-70">{journeys.length} active timelines on your shelf</p>
              </div>
              <ChevronRight size={18} className="opacity-60" />
            </button>
          </div>
        ) : null}

        {tab === "saved" ? (
          <div className="space-y-3">
            {savedCatalogItems.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedProductId(p.id)}
                className={`w-full rounded-[20px] p-3 border flex items-center gap-3 text-left cursor-pointer ${
                  dark ? "bg-[#171312] border-white/10" : "bg-white border-[#E8E2DF]"
                }`}
              >
                <img
                  src={p.heroImageUrl}
                  alt={p.name}
                  className="w-14 h-14 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm truncate">{p.name}</p>
                  <p className="text-xs opacity-70">{p.brand} · Saved product</p>
                </div>
                <ChevronRight size={16} />
              </button>
            ))}
            {savedPostItems.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setRoute("home")}
                className={`w-full rounded-[20px] p-3 border flex items-center gap-3 text-left cursor-pointer ${
                  dark ? "bg-[#171312] border-white/10" : "bg-white border-[#E8E2DF]"
                }`}
              >
                <img
                  src={m.media}
                  alt={m.caption}
                  className="w-14 h-14 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm truncate">{m.name}’s Unmask</p>
                  <p className="text-xs opacity-70 truncate">{m.caption}</p>
                </div>
                <ChevronRight size={16} />
              </button>
            ))}
            {savedCatalogItems.length === 0 && savedPostItems.length === 0 ? (
              <p className="text-sm opacity-70 text-center py-6">
                No saved items yet. Bookmark products or moments to keep them here.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Edit Profile Modal */}
      {editOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div
            className={`w-full max-w-[440px] rounded-[28px] p-6 space-y-4 shadow-2xl ${
              dark ? "bg-[#1A0A14] text-[#FFF8F4]" : "bg-[#FDFAF7] text-[#1C1917]"
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Edit Profile</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="w-8 h-8 rounded-full bg-black/10 flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold opacity-70">Display name</label>
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className={`w-full mt-1 rounded-xl px-3.5 py-2.5 text-sm border ${
                    dark ? "bg-white/10 border-white/15" : "bg-white border-[#E8E2DF]"
                  }`}
                />
              </div>
              <div>
                <label className="text-xs font-semibold opacity-70">Handle</label>
                <input
                  type="text"
                  value={handleDraft}
                  onChange={(e) => setHandleDraft(e.target.value)}
                  className={`w-full mt-1 rounded-xl px-3.5 py-2.5 text-sm border ${
                    dark ? "bg-white/10 border-white/15" : "bg-white border-[#E8E2DF]"
                  }`}
                />
              </div>
              <div>
                <label className="text-xs font-semibold opacity-70">Skin type</label>
                <select
                  value={skinDraft}
                  onChange={(e) => setSkinDraft(e.target.value)}
                  className={`w-full mt-1 rounded-xl px-3.5 py-2.5 text-sm border ${
                    dark ? "bg-white/10 border-white/15" : "bg-white border-[#E8E2DF]"
                  }`}
                >
                  {["Combination", "Dry", "Oily", "Normal", "Sensitive"].map((s) => (
                    <option key={s} value={s} className="text-black">
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold opacity-70">Bio</label>
                <textarea
                  rows={2}
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  className={`w-full mt-1 rounded-xl p-3 text-sm border resize-none ${
                    dark ? "bg-white/10 border-white/15" : "bg-white border-[#E8E2DF]"
                  }`}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveProfile}
              className="w-full py-3 rounded-full bg-[#3D0F15] text-white font-semibold text-sm cursor-pointer"
            >
              Save changes
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
