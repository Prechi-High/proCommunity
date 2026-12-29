import { useState, useMemo } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Layers,
  MoreHorizontal,
  Package,
  Search,
  Users,
  X,
} from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { INITIAL_CIRCLE_MEMBERS, type CreatorMemberItem } from "@/data/runtimeCreatorStudio";
import { isUuidId } from "@/lib/circleCompat";
import { approveCircleJoinRequest, listPendingCircleMembers } from "@/services/circleService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { useEffect } from "react";

interface CircleMembersScreenProps {
  circleId: string;
  onBack: () => void;
  onSelectCircle?: () => void;
}

export function CircleMembersScreen({
  circleId,
  onBack,
  onSelectCircle,
}: CircleMembersScreenProps) {
  const circles = useUnmaskStore((s) => s.circles);
  const circle = circles.find((c) => c.id === circleId) || circles[0];

  const [members, setMembers] = useState<CreatorMemberItem[]>(INITIAL_CIRCLE_MEMBERS);
  const [pending, setPending] = useState<{ user_id: string }[]>([]);

  useEffect(() => {
    if (!isUuidId(circleId)) return;
    void listPendingCircleMembers(circleId).then(setPending);
  }, [circleId]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMember, setSelectedMember] = useState<CreatorMemberItem | null>(null);
  const startedRoutineCount = members.filter((member) => member.startedRoutine).length;
  const trackingProductCount = members.filter((member) => member.trackingProduct).length;

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.skinType.toLowerCase().includes(q),
    );
  }, [members, searchQuery]);

  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer hover:bg-[#F3E5E7] dark:hover:bg-[#251A1E] transition-colors shrink-0"
        >
          <ArrowLeft size={19} />
        </button>

        <div>
          <h1 className="font-serif text-[24px] sm:text-[28px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
            Circle Members
          </h1>
          <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
            People in your Circle.
          </p>
        </div>
      </div>

      {pending.length > 0 ? (
        <div className="rounded-[20px] border border-[#F0D78C] bg-[#FFF8E6] dark:bg-[#2A2410] p-4 space-y-2">
          <p className="text-[14px] font-bold">Pending join requests ({pending.length})</p>
          {pending.map((p) => (
            <div key={p.user_id} className="flex items-center justify-between gap-2 text-[13px]">
              <span className="truncate font-mono text-[11px]">{p.user_id}</span>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  className="px-3 py-1 rounded-full bg-[#137333] text-white text-[12px] font-semibold"
                  onClick={() =>
                    void approveCircleJoinRequest(circleId, p.user_id, true).then(() =>
                      setPending((prev) => prev.filter((x) => x.user_id !== p.user_id)),
                    )
                  }
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="px-3 py-1 rounded-full border text-[12px] font-semibold"
                  onClick={() =>
                    void approveCircleJoinRequest(circleId, p.user_id, false).then(() =>
                      setPending((prev) => prev.filter((x) => x.user_id !== p.user_id)),
                    )
                  }
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Selected Circle Card */}
      <div className="p-3.5 rounded-[22px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <SafeImage
            src={circle?.avatarImage || circle?.coverImage || ""}
            alt={circle?.name || ""}
            className="w-12 h-12 rounded-[14px] object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2] truncate">
              {circle?.name || ""}
            </p>
            <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
              {circle?.memberCount?.toLocaleString() ?? 0} members
            </p>
          </div>
        </div>
        <ChevronRight size={19} className="text-[#6B575A] dark:text-[#A8A1A2] shrink-0" />
      </div>

      {/* 3 Stat Summary Boxes */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {/* Joined this month */}
        <div className="p-3 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs text-center space-y-1">
          <div className="w-8 h-8 mx-auto rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center">
            <Users size={15} />
          </div>
          <p className="text-[17px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
            {members.length}
          </p>
          <p className="text-[10px] sm:text-[11px] font-medium text-[#6B575A] dark:text-[#A8A1A2] leading-tight">
            Joined this month
          </p>
        </div>

        {/* Started a Routine */}
        <div className="p-3 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs text-center space-y-1">
          <div className="w-8 h-8 mx-auto rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center">
            <Layers size={15} />
          </div>
          <p className="text-[17px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
            {startedRoutineCount}
          </p>
          <p className="text-[10px] sm:text-[11px] font-medium text-[#6B575A] dark:text-[#A8A1A2] leading-tight">
            Started a Routine
          </p>
        </div>

        {/* Tracking a product */}
        <div className="p-3 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs text-center space-y-1">
          <div className="w-8 h-8 mx-auto rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center">
            <Package size={15} />
          </div>
          <p className="text-[17px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
            {trackingProductCount}
          </p>
          <p className="text-[10px] sm:text-[11px] font-medium text-[#6B575A] dark:text-[#A8A1A2] leading-tight">
            Tracking a product
          </p>
        </div>
      </div>

      {/* All Members Section */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
            All Members ({circle?.memberCount?.toLocaleString() ?? 0})
          </h2>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search
            size={17}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B575A] dark:text-[#A8A1A2]"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search members by name or skin type..."
            className="w-full min-h-[44px] pl-10 pr-10 rounded-[16px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] text-[13px] text-[#22070B] dark:text-[#F5F3F2] focus:outline-none focus:border-[#690719] shadow-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B575A] hover:text-[#22070B]"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Members List */}
        <div className="rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs divide-y divide-[#EFE2E2] dark:divide-[#261C1F] overflow-hidden">
          {filteredMembers.map((member) => (
            <div
              key={member.id}
              className="p-3.5 flex items-center justify-between hover:bg-[#FAF4F4] dark:hover:bg-[#1B1316] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <SafeImage
                  src={member.avatar}
                  alt={member.name}
                  className="w-10 h-10 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-[#22070B] dark:text-[#F5F3F2] truncate">
                    {member.name}
                  </p>
                  <div className="flex items-center gap-2 text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
                    <span>{member.joinedAgo}</span>
                    <span>•</span>
                    <span>{member.skinType}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {member.startedRoutine && (
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A]">
                    Routine Active
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Member options"
                  onClick={() => setSelectedMember(member)}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 text-[#6B575A] dark:text-[#A8A1A2] cursor-pointer"
                >
                  <MoreHorizontal size={18} />
                </button>
              </div>
            </div>
          ))}

          {filteredMembers.length === 0 && (
            <div className="p-8 text-center text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
              No members found matching "{searchQuery}".
            </div>
          )}
        </div>
      </div>

      {/* Member Options Modal */}
      {selectedMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-sm rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SafeImage
                  src={selectedMember.avatar}
                  alt={selectedMember.name}
                  className="w-11 h-11 rounded-full object-cover"
                />
                <div>
                  <h3 className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                    {selectedMember.name}
                  </h3>
                  <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
                    {selectedMember.skinType} Skin • {selectedMember.joinedAgo}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B575A] hover:bg-black/5"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#EFE2E2] dark:border-[#261C1F]">
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="w-full py-2.5 px-4 rounded-[14px] text-left text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2] hover:bg-[#FAF4F4] dark:hover:bg-[#1B1316] transition-colors cursor-pointer"
              >
                Send Direct Message
              </button>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="w-full py-2.5 px-4 rounded-[14px] text-left text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2] hover:bg-[#FAF4F4] dark:hover:bg-[#1B1316] transition-colors cursor-pointer"
              >
                Promote to Moderator
              </button>
              <button
                type="button"
                onClick={() => {
                  setMembers((prev) => prev.filter((m) => m.id !== selectedMember.id));
                  setSelectedMember(null);
                }}
                className="w-full py-2.5 px-4 rounded-[14px] text-left text-[13px] font-semibold text-[#B31D38] hover:bg-[#FAF4F4] dark:hover:bg-[#1B1316] transition-colors cursor-pointer"
              >
                Remove from Circle
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
