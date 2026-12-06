import { ArrowLeft, Users } from "lucide-react";

interface AudienceInsightsScreenProps {
  onBack: () => void;
}

export function AudienceInsightsScreen({ onBack }: AudienceInsightsScreenProps) {
  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-200">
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
            Audience analytics will appear here once they are available from the database.
          </p>
        </div>
      </div>

      <div className="py-16 px-6 rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] flex items-center justify-center text-[#690719] dark:text-[#D1687A]">
          <Users size={28} />
        </div>
        <h2 className="text-[18px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
          No audience data yet
        </h2>
        <p className="max-w-md mx-auto text-[13px] leading-relaxed text-[#6B575A] dark:text-[#A8A1A2]">
          Nothing is being synthesized locally. This screen will only render analytics returned by the backend.
        </p>
      </div>
    </div>
  );
}
