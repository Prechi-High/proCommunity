import { useEffect, useState } from "react";
import { BadgeCheck, Users } from "lucide-react";
import { CircleBackgroundMedia } from "@/components/circles/CircleBackgroundMedia";
import { supabase } from "@/services/authClient";
import { getPublicProfiles } from "@/services/publicProfiles";
import { type CircleIdentity } from "@/services/circleProgramService";

export function CircleEnter({
  circle,
  onBack,
  onEnter,
}: {
  circle: CircleIdentity;
  onBack: () => void;
  onEnter: () => void;
}) {
  const [faces, setFaces] = useState<Array<{ id: string; name: string; avatar: string | null }>>([]);

  useEffect(() => {
    let cancelled = false;
    const db = supabase;
    if (!db) return;
    void (async () => {
      try {
        const { data } = await db.from("circle_members").select("user_id").eq("circle_id", circle.id).eq("status", "active").limit(5);
        const ids = (data ?? []).map((row) => String(row.user_id));
        const profiles = await getPublicProfiles(db, ids);
        if (cancelled) return;
        setFaces(ids.map((id) => ({ id, name: profiles.get(id)?.displayName ?? "Member", avatar: profiles.get(id)?.avatarUrl ?? null })));
      } catch {
        if (!cancelled) setFaces([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [circle.id]);

  const extra = Math.max(0, circle.member_count - faces.length);

  return (
    <div className="relative mx-auto min-h-[100dvh] max-w-[480px] overflow-hidden bg-black text-white" style={{ height: "100dvh" }}>
      <CircleBackgroundMedia
        circleId={circle.id}
        mode="circle-home"
        chrome={false}
        className="absolute inset-0"
      />
      <div className="pointer-events-none absolute inset-0 z-[5]" style={{ background: "linear-gradient(to top, rgba(20,6,10,0.55) 0%, transparent 55%)" }} />
      <div className="absolute inset-x-0 top-0 z-10 flex items-center px-4 pt-4">
        <button type="button" aria-label="Back" onClick={onBack} className="flex h-10 w-10 items-center justify-center text-[26px]">
          ‹
        </button>
        <p className="flex-1 text-center text-[16px] font-bold">Unmask</p>
        <span className="w-10" />
      </div>
      <div className="absolute inset-x-0 bottom-0 z-10 px-6 pb-10">
        <div className="flex items-center gap-2">
          <h1 className="text-[32px] font-bold leading-none">{circle.name}</h1>
          <BadgeCheck size={20} className="fill-[#E72365] text-white" aria-label="Verified" />
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[14px] text-white">
          <Users size={15} />
          {circle.member_count} member{circle.member_count === 1 ? "" : "s"}
        </p>
        {circle.description ? <p className="mt-3 max-w-[34ch] text-[15px] leading-6 text-white">{circle.description} ✨</p> : null}
        {faces.length ? (
          <div className="mt-4 flex items-center">
            {faces.map((face, index) => (
              <span
                key={face.id}
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[#690719] text-[11px] font-bold"
                style={{ marginLeft: index === 0 ? 0 : -10 }}
              >
                {face.avatar ? <img src={face.avatar} alt="" className="h-full w-full object-cover" /> : face.name.charAt(0).toUpperCase()}
              </span>
            ))}
            {extra > 0 ? <span className="ml-2 rounded-full bg-black/45 px-2.5 py-1 text-[12px] font-semibold">+{extra}</span> : null}
          </div>
        ) : null}
        <button
          type="button"
          onClick={onEnter}
          className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-[#E22C69] text-[15px] font-bold text-white"
        >
          Enter Circle →
        </button>
        <div className="mt-4 flex justify-center gap-2" aria-hidden>
          <span className="h-2 w-2 rounded-full bg-[#FF3B94]" />
          <span className="h-2 w-2 rounded-full bg-[#85445A]" />
          <span className="h-2 w-2 rounded-full bg-[#85445A]" />
        </div>
      </div>
    </div>
  );
}
