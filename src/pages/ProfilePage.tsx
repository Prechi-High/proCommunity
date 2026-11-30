import { useState } from "react";
import {
  BarChart3,
  ChevronRight,
  Moon,
  Settings,
  Sun,
} from "lucide-react";
import {
  BrandMuseBadge,
  EmptyState,
  JourneyCard,
  MomentCard,
  ProductCard,
  SafeImage,
} from "@/components/ui/Primitives";
import { CATALOG_PRODUCTS } from "@/data/mockData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function ProfilePage() {
  const [tab, setTab] = useState<"moments" | "journeys" | "saved">("moments");
  const [editing, setEditing] = useState(false);

  const profile = useUnmaskStore((s) => s.profile);
  const updateProfile = useUnmaskStore((s) => s.updateProfile);
  const moments = useUnmaskStore((s) => s.moments);
  const journeys = useUnmaskStore((s) => s.journeys);
  const savedProducts = useUnmaskStore((s) => s.savedProducts);
  const savedMoments = useUnmaskStore((s) => s.savedMoments);
  const shelf = useUnmaskStore((s) => s.shelf);
  const themeMode = useUnmaskStore((s) => s.themeMode);
  const setThemeMode = useUnmaskStore((s) => s.setThemeMode);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const setRoute = useUnmaskStore((s) => s.setRoute);

  const [nameDraft, setNameDraft] = useState(profile.displayName);
  const [handleDraft, setHandleDraft] = useState(profile.handle);
  const [bioDraft, setBioDraft] = useState(profile.bio);
  const [skinDraft, setSkinDraft] = useState(profile.skinType);

  const myMoments = moments.filter((m) => m.isYours || m.creatorId === profile.id);
  const myJourneys = journeys.filter((j) => j.authorId === profile.id);
  const savedProductItems = CATALOG_PRODUCTS.filter((p) =>
    savedProducts.includes(p.id),
  );
  const savedMomentItems = moments.filter((m) => savedMoments[m.id]);

  const handleSave = () => {
    updateProfile({
      displayName: nameDraft.trim() || profile.displayName,
      handle: handleDraft.trim().replace(/^@/, "") || profile.handle,
      bio: bioDraft.trim() || profile.bio,
      skinType: skinDraft,
    });
    setEditing(false);
  };

  return (
    <div className="space-y-8">
      {/* Profile Identity Header */}
      <section className="rounded-[24px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <SafeImage
              src={profile.avatarUrl}
              alt={profile.displayName}
              className="w-20 h-20 rounded-full object-cover shrink-0 border-2 border-[#690719] dark:border-[#E78796]"
            />
            <div className="space-y-1 min-w-0">
              <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-[#111111] dark:text-[#F7F5F4] truncate">
                {profile.displayName}
              </h1>
              <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">
                @{profile.handle} · {profile.skinType} skin · {profile.location}
              </p>
              {/* Brand Muse appears ONLY when relationship exists (§14) */}
              {profile.brandMusePartner ? (
                <BrandMuseBadge
                  brandName={profile.brandMusePartner.brandName}
                  roleTitle={profile.brandMusePartner.roleTitle}
                  onClick={() =>
                    navigateContext({
                      type: "brand",
                      id: profile.brandMusePartner!.brandId,
                    })
                  }
                />
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() =>
                setThemeMode(themeMode === "dark" ? "light" : "dark")
              }
              aria-label="Toggle theme"
              className="min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {themeMode === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              <span>{themeMode === "dark" ? "Light" : "Dark"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNameDraft(profile.displayName);
                setHandleDraft(profile.handle);
                setBioDraft(profile.bio);
                setSkinDraft(profile.skinType);
                setEditing((v) => !v);
              }}
              className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px] font-semibold cursor-pointer"
            >
              {editing ? "Cancel" : "Edit profile"}
            </button>

            <button
              type="button"
              aria-label="Settings"
              onClick={() => navigateContext({ type: "settings" })}
              className="min-h-[44px] min-w-[44px] rounded-[10px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] flex items-center justify-center cursor-pointer"
            >
              <Settings size={17} />
            </button>
          </div>
        </div>

        <p className="text-[15px] leading-relaxed text-[#111111]/90 dark:text-[#F7F5F4]/90 max-w-2xl">
          {profile.bio}
        </p>

        {/* Quiet Inline Metrics (no glowing floating boxes) */}
        <div className="flex flex-wrap items-center gap-6 pt-3 border-t border-[#E8E7E5] dark:border-[#65101B] text-[13px] tabular-nums">
          <span>
            <strong className="font-semibold text-[#111111] dark:text-[#F7F5F4]">
              {myMoments.length}
            </strong>{" "}
            <span className="text-[#6B6B6B] dark:text-[#AAA4A5]">Moments</span>
          </span>
          <span>
            <strong className="font-semibold text-[#111111] dark:text-[#F7F5F4]">
              {myJourneys.length}
            </strong>{" "}
            <span className="text-[#6B6B6B] dark:text-[#AAA4A5]">Journeys</span>
          </span>
          <span>
            <strong className="font-semibold text-[#111111] dark:text-[#F7F5F4]">
              {shelf.length}
            </strong>{" "}
            <span className="text-[#6B6B6B] dark:text-[#AAA4A5]">Products on Shelf</span>
          </span>
        </div>

        {/* Inline Edit Form */}
        {editing ? (
          <div className="pt-4 border-t border-[#E8E7E5] dark:border-[#65101B] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
              <span>Display name</span>
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[14px] text-[#111111] dark:text-[#F7F5F4]"
              />
            </label>
            <label className="space-y-1 text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
              <span>Handle</span>
              <input
                type="text"
                value={handleDraft}
                onChange={(e) => setHandleDraft(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[14px] text-[#111111] dark:text-[#F7F5F4]"
              />
            </label>
            <label className="space-y-1 text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
              <span>Skin context</span>
              <select
                value={skinDraft}
                onChange={(e) => setSkinDraft(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[14px] text-[#111111] dark:text-[#F7F5F4]"
              >
                {["Combination", "Dry", "Oily", "Normal", "Sensitive"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
              <span>Bio</span>
              <input
                type="text"
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[14px] text-[#111111] dark:text-[#F7F5F4]"
              />
            </label>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={handleSave}
                className="min-h-[44px] px-5 py-2 rounded-[10px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] text-[13px] font-semibold cursor-pointer"
              >
                Save profile
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Creator Studio Entry (analytics belong here, never on Home) */}
      {profile.isCreator ? (
        <button
          type="button"
          onClick={() => navigateContext({ type: "studio" })}
          className="w-full rounded-[20px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:border-[#690719]/40 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5">
            <span className="w-11 h-11 rounded-[12px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] flex items-center justify-center shrink-0">
              <BarChart3 size={20} />
            </span>
            <div>
              <h2 className="text-[16px] font-semibold text-[#111111] dark:text-[#F7F5F4]">
                Creator Studio
              </h2>
              <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">
                Audience skin contexts, Ritual participants, Brand Muse tools & affiliate products
              </p>
            </div>
          </div>
          <ChevronRight size={18} className="text-[#6B6B6B] dark:text-[#AAA4A5] shrink-0" />
        </button>
      ) : null}

      {/* Profile Content Tabs */}
      <div className="space-y-5">
        <div className="inline-flex p-1 rounded-[12px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B]">
          {(
            [
              ["moments", "Moments"],
              ["journeys", "Journeys"],
              ["saved", "Saved"],
            ] as const
          ).map(([id, label]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`min-h-[40px] px-4 py-2 rounded-[9px] text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? "bg-[#FFFFFF] dark:bg-[#40010B] text-[#111111] dark:text-[#F7F5F4] shadow-xs"
                    : "text-[#6B6B6B] dark:text-[#AAA4A5]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {tab === "moments" ? (
          myMoments.length === 0 ? (
            <EmptyState
              title="Share your first Moment"
              reason="Post a morning routine, GRWM, or 2-week product check-in to build your creator archive."
              actionLabel="Create Moment"
              onAction={() => openMomentComposer("Morning routine")}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myMoments.map((m) => (
                <MomentCard key={m.id} moment={m} />
              ))}
            </div>
          )
        ) : null}

        {tab === "journeys" ? (
          myJourneys.length === 0 ? (
            <EmptyState
              title="No Journeys yet"
              reason="Document how a product behaves over weeks so your answers carry lived evidence."
              actionLabel="Go to Ritual & Shelf"
              onAction={() => setRoute("ritual")}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myJourneys.map((j) => (
                <JourneyCard
                  key={j.id}
                  journey={j}
                  onSelect={() => navigateContext({ type: "journey", id: j.id })}
                />
              ))}
            </div>
          )
        ) : null}

        {tab === "saved" ? (
          savedProductItems.length === 0 && savedMomentItems.length === 0 ? (
            <EmptyState
              title="Nothing saved yet"
              reason="Bookmark products in Discover or Moments on Home to compare them before buying."
              actionLabel="Explore Discover"
              onAction={() => setRoute("discover")}
            />
          ) : (
            <div className="space-y-6">
              {savedProductItems.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {savedProductItems.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      onSelect={() =>
                        navigateContext({ type: "product", id: p.id })
                      }
                    />
                  ))}
                </div>
              ) : null}
              {savedMomentItems.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {savedMomentItems.map((m) => (
                    <MomentCard key={m.id} moment={m} />
                  ))}
                </div>
              ) : null}
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
