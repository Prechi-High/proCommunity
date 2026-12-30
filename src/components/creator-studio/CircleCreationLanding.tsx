import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Users, X } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { listDiscoverCircles, listOwnedCircles } from "@/services/circleService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Circle } from "@/types/unmask";
import { CreateCircleModal } from "./CreateCircleModal";

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onCreated: (id: string) => void;
}

export function CircleCreationLanding({ open, onClose, onSelect, onCreated }: Props) {
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<"mine" | "discover">("mine");
  const [query, setQuery] = useState("");
  const [owned, setOwned] = useState<Circle[]>([]);
  const [discovered, setDiscovered] = useState<Circle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const localCircles = useUnmaskStore((s) => s.circles);
  const userId = useUnmaskStore((s) => s.currentUser?.id ?? s.profile.id);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError("");
    const request = tab === "mine" ? listOwnedCircles() : listDiscoverCircles();
    request.then((items) => {
      if (active) (tab === "mine" ? setOwned : setDiscovered)(items);
    }).catch(() => {
      if (active) setError("Could not load Circles. Please try again.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, tab, reload]);

  const items = useMemo(() => {
    const byId = new Map<string, Circle>();
    if (tab === "mine") {
      for (const circle of localCircles) if (userId && circle.creatorId === userId) byId.set(circle.id, circle);
      for (const circle of owned) byId.set(circle.id, circle);
    } else {
      for (const circle of discovered) byId.set(circle.id, circle);
    }
    const term = query.trim().toLowerCase();
    return [...byId.values()].filter((circle) => !term || `${circle.name} ${circle.topic}`.toLowerCase().includes(term));
  }, [tab, localCircles, userId, owned, discovered, query]);

  if (!open) return null;
  return <>
    {!creating && <div className="fixed inset-0 z-[79] flex items-center justify-center bg-[#240711]/55 sm:p-4" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label="Circles" onClick={(event) => event.stopPropagation()}
        className="flex h-[100dvh] w-full max-w-[560px] flex-col overflow-hidden bg-[#FFF9F7] text-[#270B12] shadow-2xl sm:h-[min(820px,94dvh)] sm:rounded-[30px]">
        <header className="flex items-center justify-between px-5 pb-3 pt-5">
          <h1 className="text-2xl font-bold">Circles</h1>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Create a Circle" onClick={() => setCreating(true)} className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E4CCD2] text-[#80113E]"><Plus size={21} /></button>
            <button type="button" aria-label="Close Circles" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full text-[#80113E]"><X size={21} /></button>
          </div>
        </header>
        <div className="space-y-4 px-5 pb-4">
          <div className="flex gap-2" role="tablist" aria-label="Circle lists">
            {(["mine", "discover"] as const).map((value) => <button key={value} type="button" role="tab" aria-selected={tab === value}
              onClick={() => { setTab(value); setQuery(""); }}
              className={`rounded-full px-5 py-2.5 text-sm font-semibold ${tab === value ? "bg-[#80113E] text-white" : "bg-[#F4E7EA] text-[#671334]"}`}>
              {value === "mine" ? "My Circles" : "Discover"}
            </button>)}
          </div>
          <label className="flex items-center gap-2 rounded-full border border-[#E4CCD2] bg-white px-4 py-2.5 text-[#80113E]">
            <Search size={18} className="shrink-0" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search Circles" className="min-w-0 flex-1 bg-transparent text-sm text-[#270B12] outline-none" />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          {loading && items.length === 0 ? <p role="status" className="py-8 text-center text-sm">Loading Circles…</p> :
            error ? <div role="alert" className="space-y-3 py-6 text-center text-sm"><p>{error}</p><button type="button" onClick={() => setReload((n) => n + 1)} className="font-semibold text-[#80113E]">Retry</button></div> :
            items.length ? <div className="space-y-3">{items.map((circle) => <button key={circle.id} type="button" onClick={() => onSelect(circle.id)}
              className="flex w-full items-center gap-3 rounded-2xl border border-[#E4CCD2] bg-white p-3 text-left">
              <SafeImage src={circle.avatarImage || circle.coverImage} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
              <span className="min-w-0 flex-1"><span className="block font-bold">{circle.name}</span><span className="block text-xs text-[#725D61]">{circle.memberCount} {circle.memberCount === 1 ? "member" : "members"} · {circle.topic}</span></span>
            </button>)}</div> :
              <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-center">
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#F5E2E7] text-[#80113E]"><Users size={36} strokeWidth={1.5} /></span>
                <h2 className="font-bold">{query ? "No matching Circles" : tab === "mine" ? "You haven’t created a Circle yet." : "No Circles to discover yet."}</h2>
                {tab === "mine" && !query && <p className="max-w-xs text-sm text-[#725D61]">Build a community and grow with people who share your goals.</p>}
              </div>}
        </div>
        <footer className="border-t border-[#E4CCD2] px-5 py-4">
          <button type="button" onClick={() => setCreating(true)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#80113E] font-semibold text-white"><Plus size={19} /> Create Circle</button>
        </footer>
      </section>
    </div>}
    <CreateCircleModal open={creating} onClose={() => setCreating(false)} onCreated={(id) => {
      setCreating(false);
      setTab("mine");
      setQuery("");
      onClose();
      onCreated(id);
    }} />
  </>;
}
