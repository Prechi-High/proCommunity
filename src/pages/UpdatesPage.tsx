import { Bell, CheckCheck, Sparkles, Zap } from "lucide-react";
import { COPY } from "@/data/mockData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function UpdatesPage() {
  const updates = useUnmaskStore((s) => s.updates);
  const ultraCases = useUnmaskStore((s) => s.ultraCases);
  const supportedUltra = useUnmaskStore((s) => s.supportedUltra);
  const sparksBalance = useUnmaskStore((s) => s.profile.sparksBalance);
  const sparkUltraCase = useUnmaskStore((s) => s.sparkUltraCase);
  const markAllNotificationsRead = useUnmaskStore((s) => s.markAllNotificationsRead);
  const markNotificationRead = useUnmaskStore((s) => s.markNotificationRead);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const setSelectedQuestionId = useUnmaskStore((s) => s.setSelectedQuestionId);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  return (
    <div
      className={`min-h-screen px-5 pt-4 pb-32 space-y-6 ${
        dark ? "bg-[#0B0909] text-[#FFF8F4]" : "bg-[#FEF4F2] text-[#1C1917]"
      }`}
    >
      <div className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Updates</h1>
          <p className={`text-sm ${dark ? "text-white/70" : "text-[#5C534F]"}`}>
            Replies, timeline reminders & Ultra Unmask progress.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="px-3 py-2 rounded-full text-xs font-semibold bg-[#F6E8F1] text-[#6E3058] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CheckCheck size={14} /> Mark read
        </button>
      </div>

      {/* Notifications List */}
      <section className="space-y-2.5">
        {updates.map((u) => (
          <button
            key={u.id}
            type="button"
            onClick={() => {
              markNotificationRead(u.id);
              setRoute(u.targetRoute);
              if (u.targetId) setSelectedQuestionId(u.targetId);
            }}
            className={`w-full rounded-[22px] p-4 border text-left flex items-start gap-3 cursor-pointer transition ${
              u.unread
                ? dark
                  ? "bg-[#22131B] border-[#FF6B9D]/40"
                  : "bg-white border-[#FF6B9D]/35 shadow-sm"
                : dark
                  ? "bg-[#151211] border-white/10 opacity-80"
                  : "bg-white/70 border-[#E8E2DF] opacity-85"
            }`}
          >
            <span
              className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                u.unread
                  ? "bg-[#FF6B9D]/20 text-[#FF6B9D]"
                  : "bg-black/5 dark:bg-white/10 text-[#746B66]"
              }`}
            >
              <Bell size={17} />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-sm">{u.title}</p>
                <span className="text-[11px] opacity-60 shrink-0">{u.timeAgo}</span>
              </div>
              <p className="text-xs opacity-75 mt-1 leading-relaxed">{u.detail}</p>
            </div>
          </button>
        ))}
      </section>

      {/* Ultra Unmask Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Sparkles size={18} className="text-[#C9A227]" />
              Ultra Unmask
            </h2>
            <p className="text-xs opacity-70">{COPY.unmaskTabSubtitle}</p>
          </div>
          <span className="px-3 py-1.5 rounded-full bg-[#F7EED4] text-[#7A4B00] text-xs font-bold inline-flex items-center gap-1">
            <Zap size={13} className="fill-[#C9A227] text-[#C9A227]" />
            {sparksBalance} Sparks
          </span>
        </div>

        <div className="space-y-3.5">
          {ultraCases.map((uc) => {
            const supported = !!supportedUltra[uc.id];
            return (
              <div
                key={uc.id}
                className={`rounded-[26px] p-4 border space-y-3 ${
                  dark ? "bg-[#151211] border-white/10" : "bg-white border-[#E8E2DF]"
                }`}
              >
                <div className="flex gap-3">
                  <img
                    src={uc.productImage}
                    alt={uc.productName}
                    className="w-20 h-20 rounded-2xl object-cover shrink-0"
                  />
                  <div className="flex-1 space-y-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFF6E8] text-[#7A4B00] text-[10px] font-bold">
                      {uc.status}
                    </span>
                    <h3 className="font-bold text-base leading-snug">{uc.title}</h3>
                    <p className="text-xs opacity-75">{uc.productName}</p>
                  </div>
                </div>

                <p className="text-sm opacity-85 leading-relaxed">{uc.summary}</p>

                {uc.findings ? (
                  <div className={`rounded-2xl p-3 text-xs space-y-1 ${dark ? "bg-white/5" : "bg-[#E8F3ED]"}`}>
                    <p className="font-bold text-[#236044]">Findings so far</p>
                    <p className="leading-relaxed">{uc.findings}</p>
                  </div>
                ) : null}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold opacity-75">
                    ⚡ {uc.sparks} Sparks · {uc.supporters} supporters
                  </span>
                  <button
                    type="button"
                    disabled={supported || sparksBalance < 10}
                    onClick={() => sparkUltraCase(uc.id, 10)}
                    className="px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition disabled:opacity-55 bg-[#F0CF69] text-[#1C1917]"
                  >
                    {supported ? "Supported (+10 ⚡)" : "Add 10 Sparks"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
