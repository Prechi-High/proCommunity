import { useEffect, useState } from "react";
import { Heart, MessageCircle } from "lucide-react";
import { supabase } from "@/services/authClient";
import { signedCircleMediaUrl } from "@/services/circleProgramService";
import { getPublicProfiles } from "@/services/publicProfiles";
import { listCircleReactions } from "@/services/circleService";

type Card = {
  id: string;
  type: string;
  body: string;
  author: string;
  avatar: string | null;
  media?: { url: string; media_type: string };
  likes: number;
};

const LABEL: Record<string, string> = {
  question: "Question",
  experience: "Update",
  update: "Update",
  progress: "Progress",
  routine: "Routine",
  product: "Product",
};

export function DiscoverMasonry() {
  const [cards, setCards] = useState<Card[]>([]);

  useEffect(() => {
    if (!supabase) return;
    void (async () => {
      const { data } = await supabase
        .from("circle_content")
        .select("id, author_id, type, body, created_at, circles!inner(visibility)")
        .eq("status", "published")
        .eq("circles.visibility", "public")
        .in("type", ["question", "experience"])
        .order("created_at", { ascending: false })
        .limit(24);
      const rows = data ?? [];
      const ids = rows.map((row) => String(row.id));
      const media = ids.length
        ? (await supabase.from("circle_content_media").select("content_id, storage_path, media_type").in("content_id", ids)).data ?? []
        : [];
      const urls = await Promise.all(media.map(async (row) => ({ ...row, url: await signedCircleMediaUrl(String(row.storage_path)) })));
      const mediaBy = new Map(urls.filter((row) => row.url).map((row) => [String(row.content_id), { url: String(row.url), media_type: String(row.media_type) }]));
      const profiles = await getPublicProfiles(supabase, rows.map((row) => String(row.author_id)));
      const reactions = await listCircleReactions(ids).catch(() => ({ counts: new Map(), mine: new Map() }));
      const next = rows.map((row) => {
        const id = String(row.id);
        const profile = profiles.get(String(row.author_id));
        return {
          id,
          type: String(row.type),
          body: String(row.body ?? ""),
          author: profile?.displayName || "Member",
          avatar: profile?.avatarUrl ?? null,
          media: mediaBy.get(id),
          likes: reactions.counts.get(id)?.like ?? 0,
        };
      }).sort((a, b) => b.likes - a.likes);
      setCards(next);
    })();
  }, []);

  if (!cards.length) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[20px] font-bold">Trending on Unmask</h2>
        <span className="text-[13px] font-semibold text-[#E22C69]">For You</span>
      </div>
      <div className="columns-2 gap-3 [column-fill:_balance]">
        {cards.map((card) => (
          <article key={card.id} className="mb-3 break-inside-avoid overflow-hidden rounded-[18px] border border-[#F0E4E6] bg-white text-[#2A0A1A]">
            <div className="flex items-center justify-between px-2.5 pt-2">
              <span className="rounded-full bg-[#2A0A1A] px-2 py-0.5 text-[10px] font-semibold text-white">{LABEL[card.type] ?? card.type}</span>
            </div>
            {card.media ? (
              card.media.media_type === "video" ? (
                <video src={card.media.url} muted playsInline preload="metadata" className="mt-2 max-h-[280px] w-full object-cover" />
              ) : (
                <img src={card.media.url} alt="" className="mt-2 max-h-[280px] w-full object-cover" />
              )
            ) : null}
            {card.body ? <p className="px-2.5 py-2 text-[13px] leading-snug">{card.body.split("\n")[0]}</p> : null}
            <div className="flex items-center gap-2 px-2.5 pb-2 text-[12px] text-[#6B575A]">
              <span className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-[#F3C6D4] text-[11px] font-bold">{card.avatar ? <img src={card.avatar} alt="" className="h-full w-full object-cover" /> : card.author.charAt(0)}</span>
              <span className="truncate">{card.author}</span>
              <span className="ml-auto flex items-center gap-1"><Heart size={12} /> {card.likes}</span>
              <MessageCircle size={12} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
