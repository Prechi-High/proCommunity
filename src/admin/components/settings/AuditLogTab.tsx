import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Download,
  History,
  Search,
  Shield,
  X,
} from "lucide-react";
import { AdminDataTable, type AdminTableColumn } from "@/admin/components/AdminDataTable";
import { AUDIT_ACTION_TYPES } from "@/admin/data/runtimeSettingsConfig";
import { useAdminSettingsStore } from "@/admin/store/useAdminSettingsStore";
import type {
  AuditActionType,
  AuditDateRange,
  AuditLogEntry,
} from "@/admin/types/settings";

function getActionBadgeClass(action: AuditActionType): string {
  switch (action) {
    case "Banned":
    case "Removed content":
      return "bg-[#2B1016] text-[#FCA5A5] border-[#690719]";
    case "Warned":
    case "Suspended":
      return "bg-[#271E12] text-[#E9C46A] border-[#59421D]";
    case "Dismissed report":
      return "bg-[#1B1316] text-[#A8A1A2] border-[#261C1F]";
    case "Role changed":
    case "Member added":
      return "bg-[#12261C] text-[#86EFAC] border-[#1F4D36]";
  }
}

function escapeCsvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function AuditLogTab() {
  const auditLog = useAdminSettingsStore((s) => s.auditLog);
  const selectedAuditEntryId = useAdminSettingsStore(
    (s) => s.selectedAuditEntryId,
  );
  const setSelectedAuditEntryId = useAdminSettingsStore(
    (s) => s.setSelectedAuditEntryId,
  );

  const [actionFilter, setActionFilter] = useState<"All" | AuditActionType>(
    "All",
  );
  const [adminFilter, setAdminFilter] = useState<string>("All");
  const [dateRange, setDateRange] = useState<AuditDateRange>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [exportTooltipOpen, setExportTooltipOpen] = useState(false);

  const uniqueAdmins = useMemo(() => {
    const names = new Set<string>();
    for (const entry of auditLog) {
      names.add(entry.adminName);
    }
    return Array.from(names);
  }, [auditLog]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return auditLog.filter((entry) => {
      if (actionFilter !== "All" && entry.action !== actionFilter) {
        return false;
      }
      if (adminFilter !== "All" && entry.adminName !== adminFilter) {
        return false;
      }
      if (dateRange === "today" && entry.daysAgo > 0) {
        return false;
      }
      if (dateRange === "7d" && entry.daysAgo > 7) {
        return false;
      }
      if (dateRange === "30d" && entry.daysAgo > 30) {
        return false;
      }
      if (!q) return true;
      return (
        entry.target.toLowerCase().includes(q) ||
        entry.reason.toLowerCase().includes(q) ||
        entry.targetHandleOrMeta.toLowerCase().includes(q)
      );
    });
  }, [auditLog, actionFilter, adminFilter, dateRange, searchTerm]);

  const selectedEntry = useMemo(
    () => auditLog.find((e) => e.id === selectedAuditEntryId) ?? null,
    [auditLog, selectedAuditEntryId],
  );

  useEffect(() => {
    if (!selectedEntry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedAuditEntryId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedEntry, setSelectedAuditEntryId]);

  const handleExportCsv = () => {
    const header = ["Timestamp", "Admin", "Action", "Target", "Reason"];
    const lines = [
      header.map(escapeCsvCell).join(","),
      ...filteredEntries.map((row) =>
        [row.timestamp, row.adminName, row.action, row.target, row.reason]
          .map(escapeCsvCell)
          .join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "unmask-admin-audit-log.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const columns: AdminTableColumn<AuditLogEntry>[] = [
    {
      key: "timestamp",
      label: "Timestamp",
      render: (entry) => (
        <span className="text-[12px] text-[#A8A1A2] whitespace-nowrap tabular-nums">
          {entry.timestamp}
        </span>
      ),
    },
    {
      key: "admin",
      label: "Admin",
      render: (entry) => (
        <span className="text-[13px] font-medium text-[#F5F3F2] whitespace-nowrap">
          {entry.adminName}
        </span>
      ),
    },
    {
      key: "action",
      label: "Action",
      render: (entry) => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11.5px] font-semibold whitespace-nowrap ${getActionBadgeClass(
            entry.action,
          )}`}
        >
          {entry.action}
        </span>
      ),
    },
    {
      key: "target",
      label: "Target",
      render: (entry) => (
        <div className="min-w-[150px]">
          <p className="text-[13px] font-medium text-[#F5F3F2] truncate">
            {entry.target}
          </p>
          <p className="text-[11.5px] text-[#A8A1A2] truncate">
            {entry.targetHandleOrMeta}
          </p>
        </div>
      ),
    },
    {
      key: "reason",
      label: "Reason",
      render: (entry) => (
        <div className="flex items-center justify-between gap-3 max-w-[320px]">
          <p className="text-[12.5px] text-[#A8A1A2] line-clamp-2">
            {entry.reason}
          </p>
          <ChevronRight
            size={15}
            className="text-[#8E8788] group-hover:text-[#F5F3F2] shrink-0 transition-colors"
          />
        </div>
      ),
    },
  ];

  const toolbar = (
    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
      <div className="flex flex-wrap items-center gap-2 flex-1">
        {/* Search target or reason */}
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A8A1A2] pointer-events-none"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search target or reason..."
            aria-label="Search audit log target or reason"
            className="w-full h-9 pl-8.5 pr-3 rounded-[10px] bg-[#0A0607] border border-[#261C1F] text-[12.5px] text-[#F5F3F2] placeholder:text-[#8E8788] focus:outline-none focus:border-[#7A0B20]"
          />
        </div>

        {/* Action filter */}
        <select
          aria-label="Filter by action type"
          value={actionFilter}
          onChange={(e) =>
            setActionFilter(e.target.value as "All" | AuditActionType)
          }
          className="h-9 rounded-[10px] bg-[#0A0607] border border-[#261C1F] px-3 text-[12.5px] text-[#F5F3F2] focus:outline-none focus:border-[#7A0B20]"
        >
          <option value="All">All actions</option>
          {AUDIT_ACTION_TYPES.map((actionType) => (
            <option key={actionType} value={actionType}>
              {actionType}
            </option>
          ))}
        </select>

        {/* Admin filter */}
        <select
          aria-label="Filter by admin"
          value={adminFilter}
          onChange={(e) => setAdminFilter(e.target.value)}
          className="h-9 rounded-[10px] bg-[#0A0607] border border-[#261C1F] px-3 text-[12.5px] text-[#F5F3F2] focus:outline-none focus:border-[#7A0B20]"
        >
          <option value="All">All admins</option>
          {uniqueAdmins.map((adminName) => (
            <option key={adminName} value={adminName}>
              {adminName}
            </option>
          ))}
        </select>

        {/* Date range filter */}
        <select
          aria-label="Filter by date range"
          value={dateRange}
          onChange={(e) => setDateRange(e.target.value as AuditDateRange)}
          className="h-9 rounded-[10px] bg-[#0A0607] border border-[#261C1F] px-3 text-[12.5px] text-[#F5F3F2] focus:outline-none focus:border-[#7A0B20]"
        >
          <option value="all">All dates</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </select>
      </div>

      {/* Export CSV button with tooltip on the right */}
      <div className="relative self-start xl:self-auto shrink-0">
        <button
          type="button"
          onClick={handleExportCsv}
          onMouseEnter={() => setExportTooltipOpen(true)}
          onMouseLeave={() => setExportTooltipOpen(false)}
          onFocus={() => setExportTooltipOpen(true)}
          onBlur={() => setExportTooltipOpen(false)}
          title="Download filtered audit log as a CSV file"
          className="h-9 px-3.5 rounded-[10px] bg-[#1B1316] hover:bg-[#241A1D] border border-[#261C1F] text-[12.5px] font-semibold text-[#F5F3F2] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Download size={14} className="text-[#D1687A]" />
          <span>Export CSV</span>
        </button>

        {exportTooltipOpen ? (
          <div
            role="tooltip"
            className="absolute right-0 bottom-[calc(100%+6px)] z-30 px-2.5 py-1.5 rounded-[8px] bg-[#1B1316] border border-[#3A2227] text-[11px] font-medium text-[#F5F3F2] whitespace-nowrap shadow-lg pointer-events-none"
          >
            Download filtered rows as CSV
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <AdminDataTable
        rows={filteredEntries}
        columns={columns}
        getRowKey={(entry) => entry.id}
        onRowClick={(entry) => setSelectedAuditEntryId(entry.id)}
        toolbar={toolbar}
        emptyIcon={History}
        emptyTitle="No matching audit entries"
        emptyDescription="No admin actions match your current filters. Try clearing the search box or expanding the date range."
      />

      {/* Side Panel for Full Audit Entry Details */}
      {selectedEntry ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Audit entry details"
          onClick={() => setSelectedAuditEntryId(null)}
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
          />

          <aside
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[460px] h-full bg-[#0A0607] border-l border-[#261C1F] text-[#F5F3F2] flex flex-col overflow-hidden"
          >
            <header className="px-5 py-4 border-b border-[#261C1F] bg-[#120C0E] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-[#D1687A]">
                  Audit log details
                </p>
                <h2 className="text-[16px] font-semibold text-[#F5F3F2] truncate mt-0.5">
                  {selectedEntry.action} · {selectedEntry.target}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAuditEntryId(null)}
                aria-label="Close audit details"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#A8A1A2] hover:text-[#F5F3F2] hover:bg-[#1B1316] cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11.5px] font-semibold ${getActionBadgeClass(
                      selectedEntry.action,
                    )}`}
                  >
                    {selectedEntry.action}
                  </span>
                  <span className="text-[12px] text-[#A8A1A2] tabular-nums">
                    {selectedEntry.timestamp}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2.5">
                    <p className="text-[11px] text-[#A8A1A2]">Admin</p>
                    <p className="text-[13.5px] font-semibold text-[#F5F3F2] mt-0.5">
                      {selectedEntry.adminName}
                    </p>
                    <p className="text-[11.5px] text-[#D1687A]">
                      {selectedEntry.adminRole}
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2.5">
                    <p className="text-[11px] text-[#A8A1A2]">Target</p>
                    <p className="text-[13.5px] font-semibold text-[#F5F3F2] mt-0.5">
                      {selectedEntry.target}
                    </p>
                    <p className="text-[11.5px] text-[#A8A1A2]">
                      {selectedEntry.targetHandleOrMeta}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-2">
                <p className="text-[12px] font-semibold text-[#D1687A]">
                  Recorded reason
                </p>
                <p className="text-[13.5px] leading-relaxed text-[#F5F3F2] bg-[#1B1316] border border-[#261C1F] rounded-[12px] p-3">
                  {selectedEntry.reason}
                </p>
              </div>

              <div className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#D1687A]">
                  <Shield size={13} />
                  <span>Full event context</span>
                </div>
                <p className="text-[13px] leading-relaxed text-[#A8A1A2]">
                  {selectedEntry.details}
                </p>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
