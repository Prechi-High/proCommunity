import { useEffect, useMemo, useRef, useState } from "react";
import {
  ACTIVITY_CHART_DATA,
  ADMIN_CHART_RANGES,
} from "@/admin/data/runtimeAdminConfig";
import { useAdminStore } from "@/admin/store/useAdminStore";
import type { ChartSeriesKey } from "@/admin/types";

const SERIES_META: {
  key: ChartSeriesKey;
  label: string;
  color: string;
}[] = [
  { key: "posts", label: "Posts", color: "#B22E46" },
  { key: "signups", label: "Signups", color: "#D1687A" },
  { key: "engagement", label: "Engagement", color: "#E78796" },
];

function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let path = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const curr = coords[i];
    const next = coords[i + 1];
    const midX = (curr.x + next.x) / 2;
    path += ` C ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${midX.toFixed(1)} ${next.y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
  }
  return path;
}

export function ActivityChart() {
  const chartRange = useAdminStore((s) => s.chartRange);
  const setChartRange = useAdminStore((s) => s.setChartRange);
  const visibleSeries = useAdminStore((s) => s.visibleSeries);
  const toggleChartSeries = useAdminStore((s) => s.toggleChartSeries);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(640);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const updateWidth = () => {
      if (node.clientWidth > 0) {
        setContainerWidth(node.clientWidth);
      }
    };
    updateWidth();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.contentRect.width > 0) {
            setContainerWidth(entry.contentRect.width);
          }
        }
      });
      observer.observe(node);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  const data = ACTIVITY_CHART_DATA[chartRange];

  const totals = useMemo(() => {
    return data.reduce(
      (acc, pt) => ({
        signups: acc.signups + pt.signups,
        posts: acc.posts + pt.posts,
        engagement: acc.engagement + pt.engagement,
      }),
      { signups: 0, posts: 0, engagement: 0 },
    );
  }, [data]);

  const height = 250;
  const padLeft = 18;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotWidth = Math.max(120, containerWidth - padLeft - padRight);
  const plotHeight = height - padTop - padBottom;

  const seriesCoords = useMemo(() => {
    const buildSeries = (key: ChartSeriesKey) => {
      const values = data.map((d) => d[key]);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const paddedMin = Math.max(0, min * 0.72);
      const span = Math.max(1, max * 1.08 - paddedMin);

      return data.map((d, idx) => {
        const x =
          padLeft +
          (idx / Math.max(1, data.length - 1)) * plotWidth;
        const ratio = (d[key] - paddedMin) / span;
        const y = padTop + plotHeight - ratio * plotHeight;
        return { x, y, value: d[key] };
      });
    };

    return {
      signups: buildSeries("signups"),
      posts: buildSeries("posts"),
      engagement: buildSeries("engagement"),
    };
  }, [data, plotWidth, plotHeight]);

  const activeIndex =
    hoveredIndex !== null && data[hoveredIndex] ? hoveredIndex : null;

  return (
    <section className="rounded-[20px] bg-[#120C0E] border border-[#261C1F] p-4 sm:p-5">
      {/* Header + Time Range Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold text-[#D1687A]">
            Growth & Engagement
          </p>
          <h2 className="text-[16px] font-bold tracking-tight text-[#F5F3F2] mt-0.5">
            Community activity
          </h2>
          <p className="text-[12.5px] text-[#A8A1A2] mt-0.5">
            Signups, posts, and engagement over time
          </p>
        </div>

        <div
          role="group"
          aria-label="Activity chart timeframe"
          className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-[#0A0607] border border-[#261C1F] self-start sm:self-auto"
        >
          {ADMIN_CHART_RANGES.map((range) => {
            const active = chartRange === range;
            return (
              <button
                key={range}
                type="button"
                onClick={() => {
                  setChartRange(range);
                  setHoveredIndex(null);
                }}
                className={`min-h-[34px] px-3 rounded-[9px] text-[12px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#7A0B20] text-[#F5F3F2]"
                    : "text-[#A8A1A2] hover:text-[#F5F3F2]"
                }`}
              >
                {range}
              </button>
            );
          })}
        </div>
      </div>

      {/* Series Toggles & Period Totals */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        {SERIES_META.map((series) => {
          const enabled = visibleSeries[series.key];
          return (
            <button
              key={series.key}
              type="button"
              onClick={() => toggleChartSeries(series.key)}
              aria-pressed={enabled}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] border text-[12px] font-medium transition-colors cursor-pointer ${
                enabled
                  ? "bg-[#1B1316] border-[#3A2B30] text-[#F5F3F2]"
                  : "bg-[#120C0E] border-[#261C1F] text-[#8E8788] opacity-65"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: series.color }}
              />
              <span>{series.label}</span>
              <span className="font-semibold text-[#D1687A] tabular-nums">
                {formatNumber(totals[series.key])}
              </span>
            </button>
          );
        })}
      </div>

      {/* Responsive Chart Container */}
      <div ref={containerRef} className="relative mt-4 w-full select-none">
        <svg
          width={containerWidth}
          height={height}
          viewBox={`0 0 ${containerWidth} ${height}`}
          className="w-full block overflow-visible"
          role="img"
          aria-label="Community activity chart showing signups, posts, and engagement"
        >
          <defs>
            {SERIES_META.map((series) => (
              <linearGradient
                key={series.key}
                id={`chart-fill-${series.key}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={series.color} stopOpacity="0.2" />
                <stop offset="100%" stopColor={series.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>

          {/* Horizontal subtle guide lines */}
          {[0, 0.33, 0.66, 1].map((step) => {
            const y = padTop + step * plotHeight;
            return (
              <line
                key={step}
                x1={padLeft}
                x2={containerWidth - padRight}
                y1={y}
                y2={y}
                stroke="#261C1F"
                strokeDasharray={step === 1 ? undefined : "4 4"}
                strokeWidth="1"
              />
            );
          })}

          {/* Hover vertical guideline */}
          {activeIndex !== null ? (
            <line
              x1={seriesCoords.posts[activeIndex].x}
              x2={seriesCoords.posts[activeIndex].x}
              y1={padTop}
              y2={padTop + plotHeight}
              stroke="#3A2B30"
              strokeWidth="1.5"
            />
          ) : null}

          {/* Curves + soft gradient fills */}
          {SERIES_META.map((series) => {
            if (!visibleSeries[series.key]) return null;
            const coords = seriesCoords[series.key];
            const pathD = buildSmoothPath(coords);
            const areaD = `${pathD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotHeight).toFixed(1)} Z`;

            return (
              <g key={series.key}>
                <path d={areaD} fill={`url(#chart-fill-${series.key})`} />
                <path
                  d={pathD}
                  fill="none"
                  stroke={series.color}
                  strokeWidth={series.key === "posts" ? 2.5 : 2.1}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {activeIndex !== null ? (
                  <circle
                    cx={coords[activeIndex].x}
                    cy={coords[activeIndex].y}
                    r={4.5}
                    fill="#120C0E"
                    stroke={series.color}
                    strokeWidth={2.5}
                  />
                ) : null}
              </g>
            );
          })}

          {/* X-axis labels */}
          {data.map((point, idx) => {
            const x = seriesCoords.posts[idx].x;
            return (
              <text
                key={point.label}
                x={x}
                y={height - 10}
                textAnchor={
                  idx === 0
                    ? "start"
                    : idx === data.length - 1
                      ? "end"
                      : "middle"
                }
                className="fill-[#A8A1A2] text-[11px] font-medium"
              >
                {point.label}
              </text>
            );
          })}

          {/* Invisible hover columns for clean pointer tracking */}
          {data.map((point, idx) => {
            const colWidth = plotWidth / Math.max(1, data.length);
            const x = seriesCoords.posts[idx].x - colWidth / 2;
            return (
              <rect
                key={point.fullDate}
                x={Math.max(0, x)}
                y={0}
                width={colWidth}
                height={height}
                fill="transparent"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => setHoveredIndex(idx)}
              />
            );
          })}
        </svg>

        {/* Tooltip Popover */}
        {activeIndex !== null ? (
          <div
            className="pointer-events-none absolute top-2 z-20 w-48 rounded-[14px] bg-[#0A0607] border border-[#261C1F] p-3 text-[12px]"
            style={{
              left:
                seriesCoords.posts[activeIndex].x > containerWidth * 0.62
                  ? Math.max(8, seriesCoords.posts[activeIndex].x - 204)
                  : Math.min(
                      containerWidth - 196,
                      seriesCoords.posts[activeIndex].x + 12,
                    ),
            }}
          >
            <p className="font-semibold text-[#F5F3F2] mb-1.5">
              {data[activeIndex].fullDate}
            </p>
            <div className="space-y-1">
              {SERIES_META.map((series) =>
                visibleSeries[series.key] ? (
                  <div
                    key={series.key}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#A8A1A2]">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: series.color }}
                      />
                      {series.label}
                    </span>
                    <span className="font-semibold text-[#F5F3F2] tabular-nums">
                      {formatNumber(data[activeIndex][series.key])}
                    </span>
                  </div>
                ) : null,
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
