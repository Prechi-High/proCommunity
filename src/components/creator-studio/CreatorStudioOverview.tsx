import { useEffect, useMemo, useState } from "react";
import { listOwnedCircles } from "@/services/circleService";
import {
  Bell,
  ChevronRight,
  Lightbulb,
  MessageSquare,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Circle } from "@/types/unmask";

interface CreatorStudioOverviewProps {
  onCreateCircle: () => void;
  onSelectCircle: (circleId: string) => void;
  onOpenQuestions: () => void;
  onOpenActivity: () => void;
  onOpenAudience: () => void;
}

export function CreatorStudioOverview({
  onCreateCircle,
  onSelectCircle,
  onOpenQuestions,
  onOpenActivity,
  onOpenAudience,
}: CreatorStudioOverviewProps) {
  const profile = useUnmaskStore((s) => s.profile);
  const currentUserId = useUnmaskStore((s) => s.currentUser?.id ?? "");
  const circles = useUnmaskStore((s) => s.circles);
  const setAppMode = useUnmaskStore((s) => s.setAppMode);
  const refreshMyCirclesFromServer = useUnmaskStore((s) => s.refreshMyCirclesFromServer);
  const questions = useUnmaskStore((s) => s.questions);
  const updates = useUnmaskStore((s) => s.updates);
  const [ownedFromServer, setOwnedFromServer] = useState<Circle[]>([]);

  useEffect(() => {
    if (!currentUserId && !profile.id) return;
    void refreshMyCirclesFromServer();
    void listOwnedCircles()
      .then((owned) => setOwnedFromServer(owned))
      .catch(() => setOwnedFromServer([]));
  }, [currentUserId, profile.id, refreshMyCirclesFromServer]);

  const ownerId = currentUserId || profile.id;
  const creatorCircles = useMemo(() => {
    const byId = new Map<string, Circle>();
    for (const c of circles) {
      if (c.creatorId === ownerId) byId.set(c.id, c);
    }
    for (const c of ownedFromServer) {
      byId.set(c.id, c);
    }
    return [...byId.values()];
  }, [circles, ownedFromServer, ownerId]);
  const circleMembers = creatorCircles.reduce((sum, circle) => sum + circle.memberCount, 0);

  const hasCircles = creatorCircles.length > 0;

  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <h1 className="font-serif text-[28px] sm:text-[32px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
            Creator Studio
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAppMode("user")}
            className="px-3 py-1.5 rounded-full text-[12px] font-semibold bg-[#690719]/10 hover:bg-[#690719]/15 dark:bg-[#7A0B20]/25 dark:hover:bg-[#7A0B20]/35 text-[#690719] dark:text-[#D1687A] transition-colors cursor-pointer"
          >
            Switch to Unmask
          </button>
          <button
            type="button"
            aria-label="Creator notifications"
            onClick={onOpenActivity}
            className="relative w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer hover:bg-[#F3E5E7] dark:hover:bg-[#251A1E] transition-colors"
          >
            <Bell size={19} />
            {updates.some((u) => u.unread) ? (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#B31D38] ring-2 ring-[#FAF2F2] dark:ring-[#1B1316]" />
            ) : null}
          </button>
        </div>
      </div>

      {/* Creator Profile Row */}
      <div className="flex items-center gap-3.5 p-3 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs">
        <SafeImage
          src={profile.avatarUrl}
          alt={profile.displayName}
          className="w-13 h-13 rounded-full object-cover border border-[#690719]/30 dark:border-[#7A0B20]/40 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2] truncate">
            @{profile.handle}
          </p>
          <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] truncate">
            {profile.bio}
          </p>
        </div>
      </div>

      {/* 3 Metric Cards Row (Tappable to Audience Insights) */}
      <button
        type="button"
        onClick={onOpenAudience}
        className="w-full grid grid-cols-3 gap-2.5 p-4 rounded-[22px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs hover:border-[#690719]/40 transition-colors text-left cursor-pointer group"
      >
        <div className="space-y-0.5">
          <p className="text-[20px] sm:text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
            —
          </p>
          <p className="text-[11px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
            Followers
          </p>
        </div>
        <div className="space-y-0.5 border-l border-[#EFE2E2] dark:border-[#261C1F] pl-3">
          <p className="text-[20px] sm:text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
            {circleMembers.toLocaleString()}
          </p>
          <p className="text-[11px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
            Circle Members
          </p>
        </div>
        <div className="space-y-0.5 border-l border-[#EFE2E2] dark:border-[#261C1F] pl-3">
          <p className="text-[20px] sm:text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
            {creatorCircles.length}
          </p>
          <p className="text-[11px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
            Circles
          </p>
        </div>
      </button>

      {/* Quick Action / Status Cards (Questions & Notifications) */}
      <div className="grid grid-cols-2 gap-3">
        {/* Questions card */}
        <button
          type="button"
          onClick={onOpenQuestions}
          className="p-4 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs hover:border-[#690719]/40 transition-colors flex items-center justify-between text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] flex items-center justify-center text-[#690719] dark:text-[#D1687A]">
              <MessageSquare size={19} />
            </div>
            <div>
              <p className="text-[17px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                {questions.length}
              </p>
              <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
                Questions
              </p>
            </div>
          </div>
          <span className="w-2.5 h-2.5 rounded-full bg-[#B31D38]" />
        </button>

        {/* Notifications card */}
        <button
          type="button"
          onClick={onOpenActivity}
          className="p-4 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs hover:border-[#690719]/40 transition-colors flex items-center justify-between text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] flex items-center justify-center text-[#690719] dark:text-[#D1687A]">
              <Bell size={19} />
            </div>
            <div>
              <p className="text-[17px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                {updates.length}
              </p>
              <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
                Notifications
              </p>
            </div>
          </div>
          <ChevronRight size={17} className="text-[#6B575A] dark:text-[#A8A1A2] group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      {/* Your Circles Section */}
      {hasCircles ? (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
              Your Circles
            </h2>
            <button
              type="button"
              onClick={onCreateCircle}
              className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer"
            >
              + New Circle
            </button>
          </div>

          <div className="space-y-2.5">
            {creatorCircles.map((circle) => (
              <button
                key={circle.id}
                type="button"
                onClick={() => onSelectCircle(circle.id)}
                className="w-full p-3.5 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs hover:border-[#690719]/40 transition-all flex items-center justify-between text-left cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SafeImage
                    src={circle.avatarImage || circle.coverImage || profile.avatarUrl}
                    alt={circle.name}
                    className="w-12 h-12 rounded-[14px] object-cover bg-[#FAF2F2] dark:bg-[#1B1316] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2] truncate">
                      {circle.name}
                    </p>
                    <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
                      {(circle.memberCount ?? 0).toLocaleString()} members
                    </p>
                    <p className="text-[11px] font-semibold text-[#1F824C] dark:text-[#38A169] mt-0.5">
                      {(circle.activeNowCount ?? 0).toLocaleString()} active now
                    </p>
                  </div>
                </div>
                <ChevronRight
                  size={19}
                  className="text-[#6B575A] dark:text-[#A8A1A2] group-hover:translate-x-0.5 transition-transform shrink-0"
                />
              </button>
            ))}
          </div>

          {/* Primary Create Circle Button */}
          <button
            type="button"
            onClick={onCreateCircle}
            className="w-full min-h-[50px] mt-2 rounded-[24px] bg-gradient-to-r from-[#800A20] via-[#690719] to-[#500412] hover:opacity-95 text-white font-semibold text-[15px] flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all active:scale-[0.99]"
          >
            <Plus size={18} strokeWidth={2.5} />
            <span>Create a Circle</span>
          </button>
        </div>
      ) : (
        /* Zero-Circle State (Matching Screenshot 2 in Part 1) */
        <div className="py-6 px-4 rounded-[28px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs text-center space-y-5 animate-in fade-in">
          <div className="w-20 h-20 mx-auto rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#690719]/15 dark:border-[#7A0B20]/30 flex items-center justify-center text-[#690719] dark:text-[#D1687A] shadow-inner">
            <Users size={36} strokeWidth={1.7} />
          </div>

          <div className="space-y-1.5 max-w-[320px] mx-auto">
            <h2 className="font-serif text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
              You haven't created a Circle yet.
            </h2>
            <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2] leading-relaxed">
              Bring people together around your products, routines, experiences, or goals.
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateCircle}
            className="w-full max-w-[340px] mx-auto min-h-[48px] rounded-[22px] bg-gradient-to-r from-[#800A20] via-[#690719] to-[#500412] hover:opacity-95 text-white font-semibold text-[14px] flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all"
          >
            <Plus size={17} strokeWidth={2.5} />
            <span>Create Your First Circle</span>
          </button>

          {/* Circle ideas card */}
          <div className="text-left p-3.5 rounded-[18px] bg-[#FAF4F4] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#FFFFFF] dark:bg-[#120C0E] flex items-center justify-center text-[#690719] dark:text-[#D1687A] shrink-0">
                <Lightbulb size={16} />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                  Circle ideas
                </p>
                <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] truncate">
                  Routines, product focus, skin goals, or a shared journey.
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-[#6B575A] dark:text-[#A8A1A2] shrink-0" />
          </div>
        </div>
      )}
    </div>
  );
}
