import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export interface AdminTableColumn<T> {
  key: string;
  label: string;
  align?: "left" | "right";
  className?: string;
  render: (row: T) => ReactNode;
}

interface AdminDataTableProps<T> {
  rows: T[];
  columns: AdminTableColumn<T>[];
  getRowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  toolbar?: ReactNode;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
}

export function AdminDataTable<T>({
  rows,
  columns,
  getRowKey,
  onRowClick,
  toolbar,
  emptyIcon: EmptyIcon,
  emptyTitle,
  emptyDescription,
}: AdminDataTableProps<T>) {
  return (
    <div className="bg-[#120C0E] rounded-[20px] border border-[#261C1F] overflow-hidden">
      {toolbar ? (
        <div className="px-4 py-3.5 border-b border-[#261C1F]">{toolbar}</div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#261C1F] bg-[#0A0607]/60">
              {columns.map((col) => (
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
            {rows.length > 0 ? (
              rows.map((row) => {
                const interactive = Boolean(onRowClick);
                return (
                  <tr
                    key={getRowKey(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onRowClick(row);
                            }
                          }
                        : undefined
                    }
                    tabIndex={interactive ? 0 : undefined}
                    role={interactive ? "button" : undefined}
                    className={`transition-colors ${
                      interactive
                        ? "hover:bg-[#1B1316] cursor-pointer group focus:outline-none focus:bg-[#1B1316]"
                        : "hover:bg-[#1B1316]/70"
                    }`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-3.5 ${
                          col.align === "right" ? "text-right" : "text-left"
                        } ${col.className ?? ""}`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={columns.length} className="px-6 py-14">
                  <div className="max-w-sm mx-auto flex flex-col items-center text-center">
                    <div className="w-11 h-11 rounded-[14px] bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#D1687A] mb-3">
                      <EmptyIcon size={20} strokeWidth={1.85} />
                    </div>
                    <h2 className="text-[15px] font-semibold text-[#F5F3F2]">
                      {emptyTitle}
                    </h2>
                    <p className="text-[12.5px] text-[#A8A1A2] mt-1 leading-relaxed">
                      {emptyDescription}
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
