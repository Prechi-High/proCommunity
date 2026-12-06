import { useEffect } from "react";
import { Sparkles, User, X } from "lucide-react";
import { UserActivityTimeline } from "@/admin/components/UserActivityTimeline";
import { useModerationStore } from "@/store/useModerationStore";
import type { CreatorAccountStatus } from "@/types/moderation";

function getStatusBadgeClass(status: CreatorAccountStatus): string {
  switch (status) {
    case "Active":
      return "bg-[#12261C] text-[#86EFAC] border-[#1F4D36]";
    case "Warned":
    case "Suspended":
      return "bg-[#271E12] text-[#E9C46A] border-[#59421D]";
    case "Banned":
      return "bg-[#2B1016] text-[#FCA5A5] border-[#690719]";
  }
}

export function CreatorDetailPanel() {
  const selectedCreatorId = useModerationStore((s) => s.selectedCreatorId);
  const creatorPanelTab = useModerationStore((s) => s.creatorPanelTab);
  const creators = useModerationStore((s) => s.creators);
  const closeCreatorPanel = useModerationStore((s) => s.closeCreatorPanel);
  const setCreatorPanelTab = useModerationStore((s) => s.setCreatorPanelTab);

  const creator = selectedCreatorId ? creators[selectedCreatorId] : null;

  useEffect(() => {
    if (!creator) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCreatorPanel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [creator, closeCreatorPanel]);

  if (!creator) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${creator.name} details`}
      onClick={closeCreatorPanel}
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
      />

      <aside
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[520px] h-full bg-[#0A0607] border-l border-[#261C1F] text-[#F5F3F2] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="px-5 py-4 border-b border-[#261C1F] bg-[#120C0E] space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {creator.avatar ? (
                <img
                  src={creator.avatar}
                  alt={creator.name}
                  className="w-11 h-11 rounded-full object-cover border border-[#261C1F] shrink-0"
                />
              ) : (
                <span className="w-11 h-11 rounded-full bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[13px] font-semibold text-[#D1687A] shrink-0">
                  {creator.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[16px] font-semibold text-[#F5F3F2] truncate">
                    {creator.name}
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getStatusBadgeClass(
                      creator.status,
                    )}`}
                  >
                    {creator.status === "Banned"
                      ? "Account closed"
                      : creator.status}
                  </span>
                </div>
                <p className="text-[12px] text-[#A8A1A2] truncate">
                  {creator.handle}
                  {creator.specialty ? ` · ${creator.specialty}` : ""}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={closeCreatorPanel}
              aria-label="Close creator panel"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#A8A1A2] hover:text-[#F5F3F2] hover:bg-[#1B1316] cursor-pointer shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          {/* Panel Tabs */}
          <div
            role="tablist"
            aria-label="Creator detail tabs"
            className="flex items-center gap-2"
          >
            {(
              [
                ["overview", "Overview"],
                ["activity", "Activity"],
              ] as const
            ).map(([tabId, label]) => {
              const active = creatorPanelTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCreatorPanelTab(tabId)}
                  className={`min-h-[34px] px-3.5 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#7A0B20] text-[#F5F3F2]"
                      : "bg-[#1B1316] text-[#A8A1A2] hover:text-[#F5F3F2] border border-[#261C1F]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {creatorPanelTab === "overview" ? (
            <div className="space-y-4">
              <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-3">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-[#D1687A]">
                  <User size={14} />
                  <span>Creator profile summary</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2.5">
                    <p className="text-[11px] text-[#A8A1A2]">Routine focus</p>
                    <p className="text-[13.5px] font-semibold text-[#F5F3F2] mt-0.5">
                      {creator.specialty || "Skincare & Routines"}
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2.5">
                    <p className="text-[11px] text-[#A8A1A2]">Followers</p>
                    <p className="text-[13.5px] font-semibold text-[#F5F3F2] mt-0.5 tabular-nums">
                      {creator.followers || "1.2k"}
                    </p>
                  </div>
                </div>

                {creator.suspensionReason ? (
                  <div className="rounded-[12px] bg-[#271E12] border border-[#59421D] px-3 py-2.5 text-[12px]">
                    <p className="font-semibold text-[#E9C46A]">
                      Active suspension until {creator.suspensionEndDate}
                    </p>
                    <p className="text-[#F5F3F2] mt-0.5">
                      {creator.suspensionReason}
                    </p>
                  </div>
                ) : null}

                {creator.banReason ? (
                  <div className="rounded-[12px] bg-[#2B1016] border border-[#690719] px-3 py-2.5 text-[12px]">
                    <p className="font-semibold text-[#FCA5A5]">
                      Account closed
                    </p>
                    <p className="text-[#F5F3F2] mt-0.5">{creator.banReason}</p>
                  </div>
                ) : null}
              </section>

              <button
                type="button"
                onClick={() => setCreatorPanelTab("activity")}
                className="w-full min-h-[42px] px-4 rounded-[12px] bg-[#1B1316] hover:bg-[#241A1D] border border-[#261C1F] text-[#F5F3F2] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Sparkles size={14} className="text-[#D1687A]" />
                <span>
                  Open Activity timeline ({creator.pastActions.length})
                </span>
              </button>
            </div>
          ) : (
            <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4">
              <UserActivityTimeline
                creator={creator}
                onNavigateToReport={closeCreatorPanel}
              />
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
