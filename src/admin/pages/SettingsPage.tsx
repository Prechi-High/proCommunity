import { Plus, X } from "lucide-react";
import { AuditLogTab } from "@/admin/components/settings/AuditLogTab";
import { NotificationsTab } from "@/admin/components/settings/NotificationsTab";
import { SafetyRulesTab } from "@/admin/components/settings/SafetyRulesTab";
import { TeamAccessTab } from "@/admin/components/settings/TeamAccessTab";
import { PLACEHOLDER_PAGE_CONFIGS } from "@/admin/data/runtimeAdminConfig";
import { SETTINGS_TABS } from "@/admin/data/runtimeSettingsConfig";
import { useAdminSettingsStore } from "@/admin/store/useAdminSettingsStore";
import { useAdminStore } from "@/admin/store/useAdminStore";

export function SettingsPage() {
  const config = PLACEHOLDER_PAGE_CONFIGS.settings;
  const queueHint = useAdminStore((s) => s.queueHint);
  const setActiveSection = useAdminStore((s) => s.setActiveSection);

  const activeTab = useAdminSettingsStore((s) => s.activeTab);
  const setActiveTab = useAdminSettingsStore((s) => s.setActiveTab);
  const setAddMemberModalOpen = useAdminSettingsStore(
    (s) => s.setAddMemberModalOpen,
  );

  const handleAddMemberClick = () => {
    setActiveTab("team");
    setAddMemberModalOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold text-[#D1687A]">
            Admin · {config.title}
          </p>
          <h1 className="text-[18px] font-semibold tracking-tight text-[#F5F3F2] mt-0.5">
            {config.title}
          </h1>
          <p className="text-[12.5px] text-[#A8A1A2] mt-0.5 max-w-2xl">
            {config.description}
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddMemberClick}
          className="min-h-[44px] px-4 py-2.5 rounded-[12px] bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer self-start sm:self-auto shrink-0 whitespace-nowrap"
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>{config.primaryActionLabel}</span>
        </button>
      </div>

      {/* Optional Queue Context Banner */}
      {queueHint ? (
        <div className="bg-[#120C0E] rounded-[16px] px-4 py-3 border border-[#3A2227] flex items-center justify-between gap-3">
          <p className="text-[13px] text-[#F5F3F2]">
            Showing{" "}
            <span className="font-semibold text-[#D1687A]">{queueHint}</span>
          </p>
          <button
            type="button"
            onClick={() =>
              setActiveSection("settings", { queueHint: null, syncUrl: false })
            }
            aria-label="Dismiss queue filter"
            className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[#A8A1A2] hover:bg-[#1B1316] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      {/* Settings Tabs */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="bg-[#120C0E] rounded-[20px] border border-[#261C1F] px-4 py-3 flex items-center gap-2 overflow-x-auto no-scrollbar"
      >
        {SETTINGS_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[34px] px-3.5 rounded-full text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? "bg-[#7A0B20] text-[#F5F3F2]"
                  : "bg-[#1B1316] text-[#A8A1A2] hover:text-[#F5F3F2] border border-[#261C1F]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      <div role="tabpanel">
        {activeTab === "team" ? <TeamAccessTab /> : null}
        {activeTab === "safety" ? <SafetyRulesTab /> : null}
        {activeTab === "notifications" ? <NotificationsTab /> : null}
        {activeTab === "audit" ? <AuditLogTab /> : null}
      </div>
    </div>
  );
}
