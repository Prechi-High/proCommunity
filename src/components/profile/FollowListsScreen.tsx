import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BadgeCheck, MoreVertical, X, LoaderCircle, Users } from "lucide-react";
import { SafeImage, formatCompactCount } from "@/components/ui/Primitives";

export type FollowListPerson = {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  verified?: boolean;
  followers?: number | null;
};

const SHOW_SUGGESTED_TAB = true;
type ListTab = "following" | "followers" | "suggested";

export function FollowListsScreen({
  initialTab,
  handle,
  counts,
  isOwner,
  people,
  suggestions,
  loading,
  error,
  onBack,
  onRetry,
  onFindPeople,
  onLoadList,
  onOpenPerson,
  followed,
  onToggleFollow,
  onDismissSuggestion,
  onReportPerson,
  viewerId,
}: {
  initialTab: "following" | "followers";
  handle: string;
  counts: { following: number; followers: number };
  isOwner: boolean;
  people: FollowListPerson[];
  suggestions: FollowListPerson[];
  loading: boolean;
  error: boolean;
  onBack: () => void;
  onRetry: () => void;
  onFindPeople: () => void;
  onLoadList: (tab: "followers" | "following") => void;
  onOpenPerson: (id: string) => void;
  followed: Record<string, boolean>;
  onToggleFollow: (id: string) => void | Promise<void>;
  onDismissSuggestion: (id: string) => void;
  onReportPerson: (person: FollowListPerson) => void;
  viewerId: string;
}) {
  const [tab, setTab] = useState<ListTab>(initialTab);
  const [pending, setPending] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [menuPerson, setMenuPerson] = useState<FollowListPerson | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setTab(initialTab), [initialTab]);
  useEffect(() => {
    const onScroll = (event: Event) => {
      const target = event.target;
      setScrolled(target instanceof HTMLElement ? target.scrollTop > 4 : window.scrollY > 4);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (!menuPerson) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuPerson(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuPerson]);

  const visibleSuggestions = useMemo(
    () => suggestions.filter((person) => person.id && !followed[person.id] && !dismissed.includes(person.id)),
    [suggestions, followed, dismissed],
  );
  const rows = tab === "suggested" ? visibleSuggestions : people;
  const emptyCopy = tab === "following"
    ? isOwner
      ? ["You're not following anyone yet", "Follow people to see their posts in your feed."]
      : ["Not following anyone yet", ""]
    : tab === "followers"
      ? ["No followers yet", isOwner ? "When people follow you, they'll show up here." : ""]
      : ["No suggestions right now", "Check back soon."];

  const follow = async (id: string) => {
    if (pending) return;
    setPending(id);
    try {
      await onToggleFollow(id);
    } finally {
      setPending(null);
    }
  };

  return (
    <section className="fixed inset-0 z-[90] flex flex-col bg-[var(--bg)] text-[var(--text)]" aria-label="Followers and following">
      <header className={"sticky top-0 z-20 h-14 shrink-0 bg-[var(--bg)] flex items-center justify-between px-4 " + (scrolled ? "border-b border-[var(--border)]" : "border-b border-transparent")}>
        <button type="button" aria-label="Back to profile" onClick={onBack} className="w-11 h-11 flex items-center justify-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2">
          <ArrowLeft size={24} />
        </button>
        <h1 className="max-w-[60%] truncate text-[16px] font-semibold">@{handle.replace(/^@/, "")}</h1>
        <span aria-hidden="true" className="w-11 h-11" />
      </header>

      <div role="tablist" aria-label="Follow lists" className="sticky top-14 z-[15] h-12 shrink-0 border-b border-[var(--border)] bg-[var(--bg)] flex">
        {([
          ["following", "Following", counts.following],
          ["followers", "Followers", counts.followers],
          ["suggested", "Suggested", null],
        ] as const).filter(([id]) => id !== "suggested" || isOwner).map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => { setTab(id); setMenuPerson(null); if (id !== "suggested") onLoadList(id); }}
            className={"relative flex-1 h-12 min-w-0 flex items-center justify-center gap-1 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-inset " + (tab === id ? "font-semibold text-[var(--text)]" : "font-medium text-[var(--text-2)]")}
          >
            <span>{label}</span>
            {count !== null ? <span>{formatCompactCount(count)}</span> : null}
            {tab === id ? <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-[1px] bg-[var(--tag)]" /> : null}
          </button>
        ))}
      </div>

      <div key={tab} className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-[var(--nav-clearance)] motion-safe:animate-[unmask-tab-icon-fade_120ms_ease-out]">
        {loading ? (
          <div aria-busy="true" className="py-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-[72px] px-4 flex items-center gap-3">
                <div className="w-14 h-14 rounded-full profile-skeleton shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="h-4 w-[120px] max-w-full rounded profile-skeleton" />
                  <div className="h-3.5 w-20 rounded profile-skeleton" />
                </div>
                <div className="w-24 h-9 rounded-lg profile-skeleton" />
                <div className="w-11 h-11 shrink-0" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="pt-16 px-4 text-center">
            <p className="text-[14px] text-[var(--text-2)]">We couldn't load this list. Try again.</p>
            <button type="button" onClick={onRetry} className="mt-4 h-11 rounded-full bg-[var(--brand)] px-6 text-[15px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2">Try again</button>
          </div>
        ) : rows.length === 0 ? (
          <div className="mt-16 px-4 flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-[var(--rose-bg)] text-[var(--tag)] flex items-center justify-center"><Users size={36} /></div>
            <h2 className="mt-4 text-[17px] font-semibold text-[var(--text)]">{emptyCopy[0]}</h2>
            {emptyCopy[1] ? <p className="mt-1.5 max-w-[280px] text-[14px] text-[var(--text-2)]">{emptyCopy[1]}</p> : null}
            {tab === "following" && isOwner ? <button type="button" onClick={onFindPeople} className="mt-4 h-11 rounded-full bg-[var(--brand)] px-6 text-[15px] font-semibold text-white">Find people</button> : null}
          </div>
        ) : (
          <div>
            {rows.map((person) => {
              const isFollowing = Boolean(followed[person.id]);
              const isMe = person.id === viewerId;
              const label = tab === "suggested" ? "Follow" : isFollowing ? "Following" : tab === "followers" ? "Follow back" : "Following";
              const neutral = label === "Following" || label === "Friends" || label === "Requested";
              return (
                <div key={person.id} className="h-[72px] px-4 flex items-center gap-3 active:bg-[var(--fill)]/50">
                  <button type="button" onClick={() => onOpenPerson(person.id)} aria-label={"Open " + person.name + " profile"} className="flex-1 min-w-0 h-full flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2">
                    <span className="w-14 h-14 shrink-0 overflow-hidden rounded-full border border-[var(--border)] bg-[var(--rose-bg)] flex items-center justify-center text-[18px] font-semibold text-[var(--tag)]">
                      {person.avatar ? <SafeImage src={person.avatar} alt={person.name} className="w-full h-full object-cover" /> : person.name.split(/\s+/).slice(0,2).map((part) => part[0]).join("").toUpperCase()}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-1 min-w-0">
                        <span className="truncate text-[16px] font-semibold text-[var(--text)]">{person.name}</span>
                        {person.verified ? <BadgeCheck size={14} className="shrink-0 text-[var(--text-2)]" aria-label="Verified" /> : null}
                      </span>
                      <span className="block truncate text-[14px] leading-5 text-[var(--text-2)]">{tab === "suggested" && person.followers != null ? formatCompactCount(person.followers) + " followers" : "@" + person.handle.replace(/^@/, "")}</span>
                    </span>
                  </button>
                  {!isMe ? (
                    <button
                      type="button"
                      disabled={pending === person.id}
                      aria-label={label + " " + person.name}
                      onClick={() => void follow(person.id)}
                      className={"h-9 min-w-24 px-4 shrink-0 rounded-lg text-[14px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 active:opacity-80 disabled:opacity-70 " + (neutral ? "bg-[var(--fill)] text-[var(--text)]" : "bg-[var(--brand)] text-white")}
                    >
                      {pending === person.id ? <LoaderCircle size={16} className="animate-spin" /> : label}
                    </button>
                  ) : null}
                  <div className="w-11 h-11 shrink-0 flex items-center justify-center">
                    {tab === "suggested" ? (
                      <button type="button" aria-label={"Dismiss suggestion, " + person.name} onClick={() => { setDismissed((prev) => [...prev, person.id]); onDismissSuggestion(person.id); }} className="w-11 h-11 flex items-center justify-center text-[var(--text-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"><X size={20} /></button>
                    ) : tab === "followers" && isOwner ? (
                      <button type="button" aria-label={"More options for " + person.name} onClick={() => setMenuPerson(person)} className="w-11 h-11 flex items-center justify-center text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"><MoreVertical size={20} /></button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {menuPerson ? (
        <div className="absolute inset-0 z-30 flex items-end bg-black/40" onClick={() => setMenuPerson(null)}>
          <div role="dialog" aria-modal="true" aria-label={"Options for " + menuPerson.name} onClick={(event) => event.stopPropagation()} className="w-full rounded-t-[24px] bg-[var(--surface)] px-4 pt-3 pb-[calc(24px+env(safe-area-inset-bottom,0px))]">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--text-2)]/40" />
            <div className="mb-3 flex items-center gap-3">
              <div className="w-11 h-11 rounded-full overflow-hidden bg-[var(--rose-bg)] flex items-center justify-center text-[var(--tag)] font-semibold">{menuPerson.avatar ? <SafeImage src={menuPerson.avatar} alt={menuPerson.name} className="w-full h-full object-cover" /> : menuPerson.name.slice(0,1).toUpperCase()}</div>
              <p className="text-[16px] font-semibold">{menuPerson.name}</p>
            </div>
            <button type="button" onClick={() => { onReportPerson(menuPerson); setMenuPerson(null); }} className="w-full min-h-11 text-left text-[15px] font-semibold text-[var(--text-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)]">Report</button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
