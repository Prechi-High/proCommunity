import { useEffect, useState } from "react";
import { Heart, MessageCircle } from "lucide-react";
import { supabase } from "@/services/authClient";
import { signedCircleMediaUrl } from "@/services/circleProgramService";
import { getPublicProfiles } from "@/services/publicProfiles";
import { listCircleReactions, listCircleContentReplies } from "@/services/circleService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { hashtagLabel } from "@/lib/tagLabel";

type Card = {
  id: string;
  type: string;
  body: string;
  author: string;
  avatar: string | null;
  media?: { url: string; media_type: string };
  likes: number;
  score: number;
};

const LABEL: Record<string, string> = {
  question: "Question",
  experience: "Update",
  update: "Update",
  progress: "Progress",
  routine: "Routine",
  product: "Product",
};

function tagOf(type: string, body: string) {
  const text = body.toLowerCase();
  if (text.includes("#question") || type === "question") return "question";
  if (text.includes("#progress")) return "progress";
  if (text.includes("#routine")) return "routine";
  if (text.includes("#experience")) return "experience";
  if (text.includes("#update")) return "update";
  return type || "update";
}

function mix(cards: Card[]) {
  const buckets = new Map<string, Card[]>();
  for (const card of cards) {
    const list = buckets.get(card.type) ?? [];
    list.push(card);
    buckets.set(card.type, list);
  }
  const reserved: Card[] = [];
  for (const key of ["question", "update", "routine", "progress", "experience"]) {
    const list = buckets.get(key);
    if (list?.length) reserved.push(list.shift()!);
  }
  const rest = [...buckets.values()].flat().sort((a, b) => b.score - a.score);
  const seen = new Set(reserved.map((card) => card.id));
  return [...reserved, ...rest.filter((card) => !seen.has(card.id))];
}

export function DiscoverMasonry() {
  const [cards, setCards] = useState<Card[]>([]);
  const [shown, setShown] = useState(12);
  const [bias, setBias] = useState<Record<string, number>>({});
  const skinType = useUnmaskStore((s) => s.profile.skinType);
  const myLocation = useUnmaskStore((s) => s.profile.location);
  const creators = useUnmaskStore((s) => s.creators);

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
        .limit(40);
      const rows = data ?? [];
      const ids = rows.map((row) => String(row.id));
      const media = ids.length
        ? (await supabase.from("circle_content_media").select("content_id, storage_path, media_type").in("content_id", ids)).data ?? []
        : [];
      const urls = await Promise.all(media.map(async (row) => ({ ...row, url: await signedCircleMediaUrl(String(row.storage_path)) })));
      const mediaBy = new Map(urls.filter((row) => row.url).map((row) => [String(row.content_id), { url: String(row.url), media_type: String(row.media_type) }]));
      const profiles = await getPublicProfiles(supabase, rows.map((row) => String(row.author_id)));
      const reactions = await listCircleReactions(ids).catch(() => ({ counts: new Map(), mine: new Map() }));
      const replies = await listCircleContentReplies(ids).catch(() => []);
      const replyCount = new Map<string, number>();
      for (const reply of replies) replyCount.set(reply.contentId, (replyCount.get(reply.contentId) ?? 0) + 1);
      const now = Date.now();
      const creatorLocationById = new Map(creators.map((c) => [c.id, c.location || ""]));
      const next = rows.map((row) => {
        const id = String(row.id);
        const profile = profiles.get(String(row.author_id));
        const counts = reactions.counts.get(id) ?? {};
        const likes = counts.like ?? 0;
        const saves = counts.save ?? 0;
        const reshares = counts.reshare ?? 0;
        const comments = replyCount.get(id) ?? 0;
        const ageHours = Math.max(0, (now - new Date(String(row.created_at)).getTime()) / 36e5);
        const recency = 1 / (ageHours + 2);
        const body = String(row.body ?? "");
        const personal = skinType && body.toLowerCase().includes(skinType.toLowerCase()) ? 2 : 0;
        const loc = (myLocation || "").toLowerCase();
        const authorLoc = (creatorLocationById.get(String(row.author_id)) || "").toLowerCase();
        const sameCountry = loc && authorLoc && (authorLoc.includes(loc) || loc.includes(authorLoc)) ? 3 : 0;
        const score = (likes + comments * 4 + saves * 5 + reshares * 3) * recency + personal + sameCountry;
        return {
          id,
          type: tagOf(String(row.type), body),
          body,
          author: profile?.displayName || "Member",
          avatar: profile?.avatarUrl ?? null,
          media: mediaBy.get(id),
          likes,
          score,
        };
      }).sort((a, b) => b.score - a.score);
      setCards(mix(next));
    })();
  }, [skinType, myLocation, creators]);

  const ordered = [...cards].sort((a, b) => (b.score + (bias[b.type] ?? 0)) - (a.score + (bias[a.type] ?? 0)));
  const visible = ordered.slice(0, shown);

  if (!cards.length) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[20px] font-bold">Trending on Unmask</h2>
        <span className="text-[13px] font-semibold text-[#E22C69]">For You</span>
      </div>
      <div className="columns-2 gap-3 [column-fill:_balance]">
        {visible.map((card) => (
          <article key={card.id} className="mb-3 break-inside-avoid overflow-hidden rounded-[18px] border border-[#F0E4E6] bg-white text-[#2A0A1A]">
            <div className="flex items-center justify-between px-2.5 pt-2">
              <span className="rounded-full bg-[#2A0A1A] px-2 py-0.5 text-[10px] font-semibold text-white">{hashtagLabel(LABEL[card.type] ?? card.type)}</span>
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
      {shown < ordered.length ? (
        <button type="button" onClick={() => { const batch = visible; const next = { ...bias }; for (const card of batch) next[card.type] = (next[card.type] ?? 0) + 1; setBias(next); setShown((n) => n + 12); }} className="w-full rounded-full border border-[#F0E4E6] py-2 text-[13px] font-semibold">Refresh feed</button>
      ) : null}
    </section>
  );
}
