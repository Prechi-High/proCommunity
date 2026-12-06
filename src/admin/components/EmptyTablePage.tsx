import type { LucideIcon } from "lucide-react";
import { Plus, X } from "lucide-react";
import { PLACEHOLDER_PAGE_CONFIGS } from "@/admin/data/runtimeAdminConfig";
import { useAdminStore } from "@/admin/store/useAdminStore";
import type { AdminSectionId } from "@/admin/types";

interface EmptyTablePageProps {
  sectionId: Exclude<AdminSectionId, "overview">;
  icon: LucideIcon;
}

export function EmptyTablePage({ sectionId, icon: Icon }: EmptyTablePageProps) {
  const config = PLACEHOLDER_PAGE_CONFIGS[sectionId];
  const queueHint = useAdminStore((s) => s.queueHint);
  const setActiveSection = useAdminStore((s) => s.setActiveSection);
  const activeFilter =
    useAdminStore((s) => s.activePlaceholderFilterBySection[sectionId]) ??
    config.filterChips[0];
  const setPlaceholderFilter = useAdminStore((s) => s.setPlaceholderFilter);

  return (
    <div className="space-y-4">
      {/* Page Header — matches feed heading sizes and weights */}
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
          className="min-h-[44px] px-4 py-2.5 rounded-[12px] bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer self-start sm:self-auto shrink-0 whitespace-nowrap"
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>{config.primaryActionLabel}</span>
        </button>
      </div>

      {/* Queue Context Banner when navigated from Needs Review */}
      {queueHint ? (
        <div className="bg-[#120C0E] rounded-[16px] px-4 py-3 border border-[#3A2227] flex items-center justify-between gap-3">
          <p className="text-[13px] text-[#F5F3F2]">
            Showing{" "}
            <span className="font-semibold text-[#D1687A]">{queueHint}</span>
          </p>
          <button
            type="button"
            onClick={() =>
              setActiveSection(sectionId, { queueHint: null, syncUrl: false })
            }
            aria-label="Dismiss queue filter"
            className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[#A8A1A2] hover:bg-[#1B1316] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      {/* Table Card — matches home feed card surface and border */}
      <div className="bg-[#120C0E] rounded-[20px] border border-[#261C1F] overflow-hidden">
        {/* Filter Chips Toolbar */}
        <div className="px-4 py-3.5 border-b border-[#261C1F] flex items-center gap-2 overflow-x-auto no-scrollbar">
          {config.filterChips.map((chip) => {
            const active = activeFilter === chip;
            return (
              <button
                key={chip}
                type="button"
                onClick={() => setPlaceholderFilter(sectionId, chip)}
                className={`min-h-[34px] px-3.5 rounded-full text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "bg-[#7A0B20] text-[#F5F3F2]"
                    : "bg-[#1B1316] text-[#A8A1A2] hover:text-[#F5F3F2] border border-[#261C1F]"
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>

        {/* Table Header & Empty State Body */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#261C1F] bg-[#0A0607]/60">
                {config.columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap ${
                      col.align === "right" ? "text-right" : "text-left"
                    }`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#261C1F] bg-[#120C0E]">
              <tr className="hover:bg-[#1B1316] transition-colors">
                <td colSpan={config.columns.length} className="px-6 py-14">
                  <div className="max-w-sm mx-auto flex flex-col items-center text-center">
                    <div className="w-11 h-11 rounded-[14px] bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#D1687A] mb-3">
                      <Icon size={20} strokeWidth={1.85} />
                    </div>
                    <h2 className="text-[15px] font-semibold text-[#F5F3F2]">
                      {config.emptyTitle}
                    </h2>
                    <p className="text-[12.5px] text-[#A8A1A2] mt-1 leading-relaxed">
                      {config.emptyDescription}
                    </p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
