import { Bell, Home, Package, Plus, User, Users } from "lucide-react";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { MainRoute } from "@/types/unmask";

export function MainNav() {
  const route = useUnmaskStore((s) => s.route);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const setCreateSheetOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const unreadCount = useUnmaskStore((s) => s.updates.filter((u) => u.unread).length);

  const items: {
    id: MainRoute | "create";
    label: string;
    Icon: typeof Home;
    badge?: number;
  }[] = [
    { id: "home", label: "Home", Icon: Home },
    { id: "updates", label: "Updates", Icon: Bell, badge: unreadCount },
    { id: "create", label: "Create", Icon: Plus },
    { id: "community", label: "Community", Icon: Users },
    { id: "products", label: "Shelf", Icon: Package },
    { id: "you", label: "You", Icon: User },
  ];

  return (
    <div className="fixed bottom-3 left-0 right-0 z-40 px-3 pointer-events-none flex justify-center">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto w-full max-w-[760px] rounded-[28px] px-2 py-2 flex items-center justify-around glass-panel border border-[#FF6B9D]/25 shadow-[0_8px_28px_rgba(61,15,21,0.16)]"
        style={{ backgroundColor: "rgba(255, 232, 240, 0.94)" }}
      >
        {items.map(({ id, label, Icon, badge }) => {
          if (id === "create") {
            return (
              <button
                key={id}
                type="button"
                aria-label="Create"
                onClick={() => setCreateSheetOpen(true)}
                className="flex-1 flex items-center justify-center cursor-pointer group"
              >
                <span
                  className="w-[52px] h-[52px] -mt-6 rounded-full flex items-center justify-center text-white shadow-[0_10px_28px_rgba(61,15,21,0.3)] transition-transform group-hover:scale-105 group-active:scale-95"
                  style={{
                    background: "linear-gradient(135deg, #FF8BC8 0%, #FF6B9D 100%)",
                  }}
                >
                  <Icon size={26} strokeWidth={2.5} />
                </span>
              </button>
            );
          }

          const active = route === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setRoute(id)}
              className="relative flex-1 flex flex-col items-center justify-center gap-1 py-1.5 min-h-[48px] cursor-pointer transition-opacity active:opacity-75"
            >
              <span className="relative">
                <Icon
                  size={21}
                  strokeWidth={active ? 2.4 : 1.9}
                  className={active ? "text-[#FF6B9D]" : "text-[#8E6874]"}
                />
                {badge && badge > 0 ? (
                  <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-[#FF6B9D]" />
                ) : null}
              </span>
              <span
                className={`text-[10px] leading-none ${
                  active ? "font-semibold text-[#FF6B9D]" : "font-medium text-[#8E6874]"
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
