import { useState } from "react";
import {
  ArrowLeft,
  Heart,
  HelpCircle,
  Layers,
  MessageCircle,
  MoreVertical,
  Pencil,
  Plus,
  Play,
  Settings,
  TrendingUp,
  Users,
} from "lucide-react";
import { CircleLiveHub } from "@/components/circles/CircleLiveHub";
import { isUuidId } from "@/lib/circleCompat";
import { SafeImage } from "@/components/ui/Primitives";
import { useUnmaskStore } from "@/store/useUnmaskStore";

interface CircleManagementScreenProps {
  circleId: string;
  onBack: () => void;
  onPostToCircle: () => void;
  onOpenQuestions: () => void;
  onOpenMembers: () => void;
  onOpenSettings: () => void;
  onCreateActivity?: () => void;
  onOpenActivity?: (activityId: string) => void;
}

export function CircleManagementScreen({
  circleId,
  onBack,
  onPostToCircle,
  onOpenQuestions,
  onOpenMembers,
  onOpenSettings,
  onCreateActivity,
  onOpenActivity,
}: CircleManagementScreenProps) {
  const circles = useUnmaskStore((s) => s.circles);
  const circle = circles.find((c) => c.id === circleId) || circles[0];

  const [menuOpen, setMenuOpen] = useState(false);

  const memberCountFormatted = circle?.memberCount?.toLocaleString() ?? "0";

  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-200">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to overview"
          className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer hover:bg-[#F3E5E7] dark:hover:bg-[#251A1E] transition-colors"
        >
          <ArrowLeft size={19} />
        </button>

        <h1 className="text-[17px] font-bold text-[#22070B] dark:text-[#F5F3F2] truncate max-w-[200px]">
          {circle?.name || "Circle Management"}
        </h1>

        <div className="relative">
          <button
            type="button"
            aria-label="Circle options"
            onClick={() => setMenuOpen((v) => !v)}
            className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer hover:bg-[#F3E5E7] dark:hover:bg-[#251A1E] transition-colors"
          >
            <MoreVertical size={19} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-[18px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xl py-1.5 z-30">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSettings();
                }}
                className="w-full px-4 py-2.5 text-left text-[13px] font-medium hover:bg-[#FAF2F2] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                Circle Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onPostToCircle();
                }}
                className="w-full px-4 py-2.5 text-left text-[13px] font-medium hover:bg-[#FAF2F2] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                New Circle Post
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenMembers();
                }}
                className="w-full px-4 py-2.5 text-left text-[13px] font-medium hover:bg-[#FAF2F2] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                Manage Members
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Circle Hero Card with Overlapping Avatar */}
      <div className="relative rounded-[28px] overflow-hidden bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs">
        {/* Banner */}
        <div className="h-36 sm:h-44 w-full relative overflow-hidden bg-gradient-to-r from-[#EED0C4] via-[#F4DDD2] to-[#E5BEAD] dark:from-[#331D24] dark:via-[#26161B] dark:to-[#1B0F13]">
          <SafeImage
            src={circle?.coverImage || "/assets/journal/shine.webp"}
            alt={circle?.name || "Circle"}
            className="w-full h-full object-cover mix-blend-multiply opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
        </div>

        {/* Content Container */}
        <div className="px-5 pb-5 pt-0 relative">
          {/* Overlapping Avatar */}
          <div className="-mt-11 mb-3 relative z-10 flex items-end justify-between">
            <SafeImage
              src={circle?.creatorAvatar || circle?.coverImage || "/assets/journal/cleansing.webp"}
              alt={circle?.name || "Circle avatar"}
              className="w-20 h-20 rounded-[22px] object-cover ring-4 ring-[#FFFFFF] dark:ring-[#120C0E] shadow-md bg-[#FAF2F2] dark:bg-[#1B1316]"
            />
            <span className="px-3 py-1 rounded-full text-[12px] font-bold bg-[#E6F4EA] dark:bg-[#1E3A2B] text-[#137333] dark:text-[#5BB974] flex items-center gap-1 shadow-xs">
              <TrendingUp size={13} />
              <span>↑ +86 this month</span>
            </span>
          </div>

          {/* Title & Metadata */}
          <div className="space-y-1">
            <h2 className="font-serif text-[24px] sm:text-[26px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
              {circle?.name || "Glow Circle 💛"}
            </h2>
            <p className="text-[14px] text-[#6B575A] dark:text-[#A8A1A2]">
              {memberCountFormatted} members
            </p>
            {circle?.description && (
              <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2] pt-1 leading-relaxed">
                {circle.description}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 4 Action Quick-Buttons (Post, Questions, Members, Settings) */}
      <div className="grid grid-cols-4 gap-2">
        {/* Post to Circle */}
        <button
          type="button"
          onClick={onPostToCircle}
          className="p-3 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-[#690719]/40 transition-all group"
        >
          <div className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center group-hover:scale-105 transition-transform">
            <Pencil size={18} />
          </div>
          <span className="text-[11px] font-semibold text-[#22070B] dark:text-[#F5F3F2] leading-tight">
            Post to Circle
          </span>
        </button>

        {/* Questions */}
        <button
          type="button"
          onClick={onOpenQuestions}
          className="p-3 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-[#690719]/40 transition-all group"
        >
          <div className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center group-hover:scale-105 transition-transform">
            <HelpCircle size={18} />
          </div>
          <span className="text-[11px] font-semibold text-[#22070B] dark:text-[#F5F3F2] leading-tight">
            Questions (12)
          </span>
        </button>

        {/* Members */}
        <button
          type="button"
          onClick={onOpenMembers}
          className="p-3 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-[#690719]/40 transition-all group"
        >
          <div className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center group-hover:scale-105 transition-transform">
            <Users size={18} />
          </div>
          <span className="text-[11px] font-semibold text-[#22070B] dark:text-[#F5F3F2] leading-tight">
            Members ({memberCountFormatted})
          </span>
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="p-3 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-[#690719]/40 transition-all group"
        >
          <div className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center group-hover:scale-105 transition-transform">
            <Settings size={18} />
          </div>
          <span className="text-[11px] font-semibold text-[#22070B] dark:text-[#F5F3F2] leading-tight">
            Settings
          </span>
        </button>
      </div>

      {isUuidId(circleId) ? (
        <CircleLiveHub
          circleId={circleId}
          mode="creator"
          onCreateActivity={onCreateActivity}
          onOpenActivity={onOpenActivity}
        />
      ) : null}

      {/* Circle Activity (This Week) */}
      <div className="rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 sm:p-5 shadow-xs space-y-4">
        <h3 className="text-[16px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
          Circle Activity (This Week)
        </h3>

        <div className="divide-y divide-[#EFE2E2] dark:divide-[#261C1F]">
          {/* New members */}
          <div className="py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center">
                <Users size={17} />
              </div>
              <span className="text-[14px] font-medium text-[#22070B] dark:text-[#F5F3F2]">
                New members
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[12px] font-bold bg-[#E6F4EA] dark:bg-[#1E3A2B] text-[#137333] dark:text-[#5BB974]">
              +24
            </span>
          </div>

          {/* Questions asked */}
          <div className="py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center">
                <MessageCircle size={17} />
              </div>
              <span className="text-[14px] font-medium text-[#22070B] dark:text-[#F5F3F2]">
                Questions asked
              </span>
            </div>
            <span className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
              12
            </span>
          </div>

          {/* New posts */}
          <div className="py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center">
                <Play size={17} />
              </div>
              <span className="text-[14px] font-medium text-[#22070B] dark:text-[#F5F3F2]">
                New posts
              </span>
            </div>
            <span className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
              8
            </span>
          </div>

          {/* Started a Routine */}
          <div className="py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center">
                <Layers size={17} />
              </div>
              <span className="text-[14px] font-medium text-[#22070B] dark:text-[#F5F3F2]">
                Started a Routine
              </span>
            </div>
            <span className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
              37
            </span>
          </div>
        </div>
      </div>

      {/* Circle Posts List if any */}
      {circle?.posts && circle.posts.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
              Recent Circle Posts ({circle.posts.length})
            </h3>
            <button
              type="button"
              onClick={onPostToCircle}
              className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer"
            >
              + Post
            </button>
          </div>

          <div className="space-y-2.5">
            {circle.posts.map((post) => (
              <div
                key={post.id}
                className="p-3.5 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <SafeImage
                      src={post.authorAvatar}
                      alt={post.authorName}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <div>
                      <p className="text-[13px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                        {post.authorName}
                      </p>
                      <p className="text-[11px] text-[#6B575A] dark:text-[#A8A1A2]">
                        {post.timeAgo}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-[13px] text-[#22070B] dark:text-[#F5F3F2] leading-relaxed">
                  {post.caption}
                </p>

                {post.mediaImage && (
                  <SafeImage
                    src={post.mediaImage}
                    alt="Post media"
                    className="w-full h-44 rounded-[14px] object-cover"
                  />
                )}

                <div className="flex items-center gap-4 text-[12px] text-[#6B575A] dark:text-[#A8A1A2] pt-1">
                  <span className="flex items-center gap-1">
                    <Heart size={14} />
                    <span>{post.likes}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageCircle size={14} />
                    <span>{post.comments}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
