import {
  ArrowLeft,
  Circle,
  Droplet,
  Layers,
  Shield,
  Sparkles,
  Target,
  Users,
  Box,
} from "lucide-react";

interface AudienceInsightsScreenProps {
  onBack: () => void;
}

export function AudienceInsightsScreen({ onBack }: AudienceInsightsScreenProps) {
  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to overview"
          className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer hover:bg-[#F3E5E7] dark:hover:bg-[#251A1E] transition-colors shrink-0"
        >
          <ArrowLeft size={19} />
        </button>

        <div>
          <h1 className="font-serif text-[24px] sm:text-[28px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
            Audience Insights
          </h1>
          <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
            Get to know your people and what they're focused on right now.
          </p>
        </div>
      </div>

      {/* 4 Metric Cards in 2x2 Grid */}
      <div className="grid grid-cols-2 gap-3">
        {/* Followers */}
        <div className="p-4 rounded-[22px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs space-y-1.5">
          <div className="flex items-center gap-2 text-[#690719] dark:text-[#D1687A]">
            <Users size={18} />
            <span className="text-[20px] sm:text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
              12.4K
            </span>
          </div>
          <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
            Followers
          </p>
        </div>

        {/* Circle Members */}
        <div className="p-4 rounded-[22px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs space-y-1.5">
          <div className="flex items-center gap-2 text-[#690719] dark:text-[#D1687A]">
            <Users size={18} />
            <span className="text-[20px] sm:text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
              2.8K
            </span>
          </div>
          <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
            Circle Members
          </p>
        </div>

        {/* Tracking Products */}
        <div className="p-4 rounded-[22px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs space-y-1.5">
          <div className="flex items-center gap-2 text-[#690719] dark:text-[#D1687A]">
            <Layers size={18} />
            <span className="text-[20px] sm:text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
              318
            </span>
          </div>
          <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
            Tracking Products
          </p>
        </div>

        {/* Started a Ritual */}
        <div className="p-4 rounded-[22px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs space-y-1.5">
          <div className="flex items-center gap-2 text-[#690719] dark:text-[#D1687A]">
            <Sparkles size={18} />
            <span className="text-[20px] sm:text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
              126
            </span>
          </div>
          <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
            Started a Ritual
          </p>
        </div>
      </div>

      {/* Skin Types Card with SVG Donut Chart */}
      <div className="rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-5 shadow-xs space-y-4">
        <h2 className="text-[17px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
          Skin Types
        </h2>

        <div className="flex flex-col sm:flex-row items-center justify-around gap-6 pt-1 pb-2">
          {/* SVG Donut Chart */}
          <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
            <svg
              className="w-full h-full -rotate-90 transform"
              viewBox="0 0 100 100"
              aria-label="Skin type distribution donut chart"
            >
              {/* Radius 36 -> Circumference = 2 * PI * 36 = 226.19 */}
              {/* Combination: 42% -> 95.0 */}
              <circle
                cx="50"
                cy="50"
                r="36"
                fill="transparent"
                stroke="#690719"
                strokeWidth="14"
                strokeDasharray="95 226.2"
                strokeDashoffset="0"
              />
              {/* Oily: 28% -> 63.3 */}
              <circle
                cx="50"
                cy="50"
                r="36"
                fill="transparent"
                stroke="#A83248"
                strokeWidth="14"
                strokeDasharray="63.3 226.2"
                strokeDashoffset="-95"
              />
              {/* Dry: 18% -> 40.7 */}
              <circle
                cx="50"
                cy="50"
                r="36"
                fill="transparent"
                stroke="#DE8394"
                strokeWidth="14"
                strokeDasharray="40.7 226.2"
                strokeDashoffset="-158.3"
              />
              {/* Sensitive: 12% -> 27.2 */}
              <circle
                cx="50"
                cy="50"
                r="36"
                fill="transparent"
                stroke="#F4C5CE"
                strokeWidth="14"
                strokeDasharray="27.2 226.2"
                strokeDashoffset="-199"
              />
            </svg>

            {/* Center Label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-[10px] text-[#6B575A] dark:text-[#A8A1A2] font-medium leading-none">
                Most common
              </span>
              <span className="text-[13px] font-bold text-[#22070B] dark:text-[#F5F3F2] leading-tight mt-0.5">
                Combination
              </span>
              <span className="text-[16px] font-extrabold text-[#690719] dark:text-[#D1687A] leading-none mt-0.5 tabular-nums">
                42%
              </span>
            </div>
          </div>

          {/* Legend */}
          <div className="space-y-2.5 w-full max-w-[200px]">
            <div className="flex items-center justify-between text-[13px]">
              <span className="flex items-center gap-2 text-[#22070B] dark:text-[#F5F3F2] font-medium">
                <span className="w-3 h-3 rounded-full bg-[#690719] shrink-0" />
                <span>Combination</span>
              </span>
              <span className="font-bold tabular-nums text-[#22070B] dark:text-[#F5F3F2]">
                42%
              </span>
            </div>

            <div className="flex items-center justify-between text-[13px]">
              <span className="flex items-center gap-2 text-[#22070B] dark:text-[#F5F3F2] font-medium">
                <span className="w-3 h-3 rounded-full bg-[#A83248] shrink-0" />
                <span>Oily</span>
              </span>
              <span className="font-bold tabular-nums text-[#22070B] dark:text-[#F5F3F2]">
                28%
              </span>
            </div>

            <div className="flex items-center justify-between text-[13px]">
              <span className="flex items-center gap-2 text-[#22070B] dark:text-[#F5F3F2] font-medium">
                <span className="w-3 h-3 rounded-full bg-[#DE8394] shrink-0" />
                <span>Dry</span>
              </span>
              <span className="font-bold tabular-nums text-[#22070B] dark:text-[#F5F3F2]">
                18%
              </span>
            </div>

            <div className="flex items-center justify-between text-[13px]">
              <span className="flex items-center gap-2 text-[#22070B] dark:text-[#F5F3F2] font-medium">
                <span className="w-3 h-3 rounded-full bg-[#F4C5CE] shrink-0" />
                <span>Sensitive</span>
              </span>
              <span className="font-bold tabular-nums text-[#22070B] dark:text-[#F5F3F2]">
                12%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Common Interests / Concerns */}
      <div className="rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-5 shadow-xs space-y-3.5">
        <h2 className="text-[17px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
          Common Interests / Concerns
        </h2>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-3.5 py-2 rounded-full text-[13px] font-semibold bg-[#FAF2F2] dark:bg-[#1B1316] text-[#22070B] dark:text-[#F5F3F2] border border-[#EFE2E2] dark:border-[#2C2023] inline-flex items-center gap-1.5 shadow-xs">
            <Target size={15} className="text-[#690719] dark:text-[#D1687A]" />
            <span>Dark spots</span>
          </span>

          <span className="px-3.5 py-2 rounded-full text-[13px] font-semibold bg-[#FAF2F2] dark:bg-[#1B1316] text-[#22070B] dark:text-[#F5F3F2] border border-[#EFE2E2] dark:border-[#2C2023] inline-flex items-center gap-1.5 shadow-xs">
            <Sparkles size={15} className="text-[#690719] dark:text-[#D1687A]" />
            <span>Acne</span>
          </span>

          <span className="px-3.5 py-2 rounded-full text-[13px] font-semibold bg-[#FAF2F2] dark:bg-[#1B1316] text-[#22070B] dark:text-[#F5F3F2] border border-[#EFE2E2] dark:border-[#2C2023] inline-flex items-center gap-1.5 shadow-xs">
            <Box size={15} className="text-[#690719] dark:text-[#D1687A]" />
            <span>Texture</span>
          </span>

          <span className="px-3.5 py-2 rounded-full text-[13px] font-semibold bg-[#FAF2F2] dark:bg-[#1B1316] text-[#22070B] dark:text-[#F5F3F2] border border-[#EFE2E2] dark:border-[#2C2023] inline-flex items-center gap-1.5 shadow-xs">
            <Shield size={15} className="text-[#690719] dark:text-[#D1687A]" />
            <span>Barrier repair</span>
          </span>

          <span className="px-3.5 py-2 rounded-full text-[13px] font-semibold bg-[#FAF2F2] dark:bg-[#1B1316] text-[#22070B] dark:text-[#F5F3F2] border border-[#EFE2E2] dark:border-[#2C2023] inline-flex items-center gap-1.5 shadow-xs">
            <Droplet size={15} className="text-[#690719] dark:text-[#D1687A]" />
            <span>Oil control</span>
          </span>
        </div>
      </div>
    </div>
  );
}
