import { useMemo, useState } from "react";
import { ChevronRight, History, Sparkles, X } from "lucide-react";
import { AdminDataTable, type AdminTableColumn } from "@/admin/components/AdminDataTable";
import { CreatorDetailPanel } from "@/admin/components/CreatorDetailPanel";
import { useAdminStore } from "@/admin/store/useAdminStore";
import { useModerationStore } from "@/store/useModerationStore";
import type { CreatorAccountStatus, ModeratedCreator } from "@/types/moderation";

type CreatorStatusFilter = "All" | CreatorAccountStatus;

function getCreatorStatusBadge(status: CreatorAccountStatus): string {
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

export function CreatorsPage() {
  const creatorsMap = useModerationStore((s) => s.creators);
  const openCreatorPanel = useModerationStore((s) => s.openCreatorPanel);
  const searchQuery = useAdminStore((s) => s.searchQuery);
  const queueHint = useAdminStore((s) => s.queueHint);
  const setActiveSection = useAdminStore((s) => s.setActiveSection);

  const [statusFilter, setStatusFilter] = useState<CreatorStatusFilter>("All");

  const creatorsList = useMemo(() => Object.values(creatorsMap), [creatorsMap]);

  const statusCounts = useMemo(() => {
    return {
      All: creatorsList.length,
      Active: creatorsList.filter((c) => c.status === "Active").length,
      Warned: creatorsList.filter((c) => c.status === "Warned").length,
      Suspended: creatorsList.filter((c) => c.status === "Suspended").length,
      Banned: creatorsList.filter((c) => c.status === "Banned").length,
    };
  }, [creatorsList]);

  const filteredCreators = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return creatorsList.filter((c) => {
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q) ||
        (c.specialty ?? "").toLowerCase().includes(q)
      );
    });
  }, [creatorsList, statusFilter, searchQuery]);

  const columns: AdminTableColumn<ModeratedCreator>[] = [
    {
      key: "creator",
      label: "Creator",
      render: (creator) => (
        <div className="flex items-center gap-2.5 min-w-[180px]">
          {creator.avatar ? (
            <img
              src={creator.avatar}
              alt={creator.name}
              className="w-8 h-8 rounded-full object-cover border border-[#261C1F] shrink-0"
            />
          ) : (
            <span className="w-8 h-8 rounded-full bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[11px] font-semibold text-[#D1687A] shrink-0">
              {creator.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#F5F3F2] truncate">
              {creator.name}
            </p>
            <p className="text-[11.5px] text-[#A8A1A2] truncate">
              {creator.handle}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "specialty",
      label: "Routine focus",
      render: (creator) => (
        <span className="text-[12.5px] text-[#A8A1A2] whitespace-nowrap">
          {creator.specialty || "Skincare & Routines"}
        </span>
      ),
    },
    {
      key: "warnings",
      label: "Warnings",
      render: (creator) => (
        <span className="text-[12.5px] font-medium text-[#F5F3F2] tabular-nums whitespace-nowrap">
          {creator.warningCount}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Activity events",
      render: (creator) => (
        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[#A8A1A2] tabular-nums whitespace-nowrap">
          <History size={13} className="text-[#D1687A]" />
          <span>{creator.pastActions.length}</span>
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      align: "right",
      render: (creator) => (
        <span className="inline-flex items-center gap-2 justify-end">
          <span
            className={`px-2.5 py-0.5 rounded-full border text-[11.5px] font-semibold whitespace-nowrap ${getCreatorStatusBadge(
              creator.status,
            )}`}
          >
            {creator.status === "Banned" ? "Account closed" : creator.status}
          </span>
          <ChevronRight
            size={15}
            className="text-[#8E8788] group-hover:text-[#F5F3F2] transition-colors"
          />
        </span>
      ),
    },
  ];

  const toolbar = (
    <div className="flex flex-wrap items-center gap-1.5">
      {(["All", "Active", "Warned", "Suspended", "Banned"] as const).map(
        (status) => {
          const active = statusFilter === status;
          const label = status === "Banned" ? "Account closed" : status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`min-h-[34px] px-3.5 rounded-full text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
                active
                  ? "bg-[#7A0B20] text-[#F5F3F2]"
                  : "bg-[#1B1316] text-[#A8A1A2] hover:text-[#F5F3F2] border border-[#261C1F]"
              }`}
            >
              {label} ({statusCounts[status]})
            </button>
          );
        },
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold text-[#D1687A]">
            Admin · Creators
          </p>
          <h1 className="text-[18px] font-semibold tracking-tight text-[#F5F3F2] mt-0.5">
            Creators
          </h1>
          <p className="text-[12.5px] text-[#A8A1A2] mt-0.5">
            Inspect creator standing, warning counts, and complete moderation activity timelines.
          </p>
        </div>
      </div>

      {queueHint ? (
        <div className="bg-[#120C0E] rounded-[16px] px-4 py-3 border border-[#3A2227] flex items-center justify-between gap-3">
          <p className="text-[13px] text-[#F5F3F2]">
            Showing{" "}
            <span className="font-semibold text-[#D1687A]">{queueHint}</span>
          </p>
          <button
            type="button"
            onClick={() =>
              setActiveSection("creators", { queueHint: null, syncUrl: false })
            }
            aria-label="Dismiss queue filter"
            className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[#A8A1A2] hover:bg-[#1B1316] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      <AdminDataTable
        rows={filteredCreators}
        columns={columns}
        getRowKey={(c) => c.id}
        onRowClick={(c) => openCreatorPanel(c.id, "activity")}
        toolbar={toolbar}
        emptyIcon={Sparkles}
        emptyTitle="No matching creators"
        emptyDescription="No creators match your current search or status filter."
      />

      <CreatorDetailPanel />
    </div>
  );
}
