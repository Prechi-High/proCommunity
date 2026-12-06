import { useState, type MouseEvent } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  FileText,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
import { SUMMARY_METRICS } from "@/admin/data/runtimeAdminConfig";
import { useAdminStore } from "@/admin/store/useAdminStore";
import type { AdminTimeFilter, SummaryMetricCardData } from "@/admin/types";

const CARD_ICONS: Record<SummaryMetricCardData["id"], typeof Users> = {
  "total-users": Users,
  "total-creators": Sparkles,
  "active-brands": Store,
  "posts-today": FileText,
};

const SPARKLINE_COLORS: Record<SummaryMetricCardData["id"], string> = {
  "total-users": "#B22E46",
  "total-creators": "#D1687A",
  "active-brands": "#D1687A",
  "posts-today": "#B22E46",
};

const SPARKLINE_DATES_BY_FILTER: Record<AdminTimeFilter, string[]> = {
  today: [
    "Dec 4 · 6:00 AM",
    "Dec 4 · 9:00 AM",
    "Dec 4 · 12:00 PM",
    "Dec 4 · 3:00 PM",
    "Dec 4 · 6:00 PM",
    "Dec 4 · 9:00 PM",
    "Dec 4 · Now",
  ],
  week: [
    "Nov 28, 2026",
    "Nov 29, 2026",
    "Nov 30, 2026",
    "Dec 1, 2026",
    "Dec 2, 2026",
    "Dec 3, 2026",
    "Dec 4, 2026",
  ],
  month: [
    "Nov 6, 2026",
    "Nov 11, 2026",
    "Nov 16, 2026",
    "Nov 21, 2026",
    "Nov 26, 2026",
    "Nov 30, 2026",
    "Dec 4, 2026",
  ],
};

function Sparkline({
  points,
  dates,
  id,
  strokeColor,
}: {
  points: number[];
  dates: string[];
  id: string;
  strokeColor: string;
}) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const width = 120;
  const height = 40;
  const padX = 3;
  const padY = 5;

  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1, max - min);

  const coords = points.map((value, idx) => {
    const x =
      padX + (idx / Math.max(1, points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((value - min) / span) * (height - padY * 2);
    return { x, y, value };
  });

  const linePath = coords
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`,
    )
    .join(" ");

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;
  const gradientId = `spark-${id}`;

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(relX * Math.max(0, points.length - 1));
    setHoverIndex(idx);
  };

  const activePoint = hoverIndex !== null ? coords[hoverIndex] : null;
  const activeDate =
    hoverIndex !== null ? (dates[hoverIndex] ?? "Dec 4, 2026") : "";

  return (
    <div
      className="relative w-full h-10 cursor-crosshair"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoverIndex(null)}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full h-10 overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />

        {activePoint ? (
          <>
            <line
              x1={activePoint.x}
              x2={activePoint.x}
              y1={0}
              y2={height}
              stroke="#3A2B30"
              strokeWidth="1"
              strokeDasharray="2 2"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r={3.5}
              fill={strokeColor}
              stroke="#F5F3F2"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </>
        ) : null}
      </svg>

      {activePoint ? (
        <div
          role="tooltip"
          style={{
            left: `${(activePoint.x / width) * 100}%`,
          }}
          className={`absolute bottom-[calc(100%+6px)] z-30 pointer-events-none rounded-[8px] bg-[#1B1316] border border-[#3A2B30] px-2 py-1 shadow-xl whitespace-nowrap ${
            hoverIndex !== null && hoverIndex <= 1
              ? "translate-x-0"
              : hoverIndex !== null && hoverIndex >= points.length - 2
                ? "-translate-x-full"
                : "-translate-x-1/2"
          }`}
        >
          <p className="text-[11px] font-semibold text-[#F5F3F2] tabular-nums leading-tight">
            {activePoint.value.toLocaleString()}
          </p>
          <p className="text-[10px] text-[#A8A1A2] leading-tight">
            {activeDate}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function SummaryCards() {
  const timeFilter = useAdminStore((s) => s.timeFilter);
  const sparklineDates = SPARKLINE_DATES_BY_FILTER[timeFilter];

  return (
    <section aria-label="Key community metrics">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {SUMMARY_METRICS.map((metric) => {
          const Icon = CARD_ICONS[metric.id];
          const value = metric.valueByFilter[timeFilter];
          const change = metric.changeByFilter[timeFilter];
          const sparkline = metric.sparklineByFilter[timeFilter];
          const ChangeIcon =
            change.direction === "up" ? ArrowUpRight : ArrowDownRight;

          return (
            <div
              key={metric.id}
              className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 flex flex-col justify-between gap-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#D1687A]">
                  {metric.label}
                </span>
                <span className="w-8 h-8 rounded-[10px] bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#D1687A]">
                  <Icon size={15} strokeWidth={1.9} />
                </span>
              </div>

              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[22px] font-bold tracking-tight text-[#F5F3F2] leading-none tabular-nums">
                    {value}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#1B1316] border border-[#261C1F] text-[11.5px] font-semibold text-[#F5F3F2] tabular-nums">
                      <ChangeIcon size={12} strokeWidth={2.1} />
                      {change.percent}
                    </span>
                    <span className="text-[11.5px] text-[#A8A1A2]">
                      {change.comparisonLabel}
                    </span>
                  </div>
                </div>

                <div className="w-24 sm:w-28 shrink-0">
                  <Sparkline
                    points={sparkline}
                    dates={sparklineDates}
                    id={`${metric.id}-${timeFilter}`}
                    strokeColor={SPARKLINE_COLORS[metric.id]}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
