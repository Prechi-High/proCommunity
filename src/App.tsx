import { useCallback, useEffect, useState } from "react";
import { AdminDashboard } from "@/admin/AdminDashboard";
import { CreatorProfileOverlay } from "@/components/navigation/CreatorProfileOverlay";
import { KeepAliveTabs } from "@/components/navigation/KeepAliveTabs";
import { GlobalSheets } from "@/components/sheets/GlobalSheets";
import { ReportContentSheet } from "@/components/sheets/ReportContentSheet";
import { AppShell } from "@/components/shell/AppShell";
import { useBackNavigation } from "@/navigation/useBackNavigation";
import { CreatorStudioPage } from "@/pages/CreatorStudioPage";
import { NotificationsPage } from "@/pages/NotificationsPage";
import { AuthModal } from "@/components/auth/AuthModal";
import { getOnboardingCompleted, subscribeToAuthChanges } from "@/services/authClient";
import { useUnmaskStore } from "@/store/useUnmaskStore";

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function ConsumerApp() {
  const themeMode = useUnmaskStore((s) => s.themeMode);
  const reducedMotion = useUnmaskStore((s) => s.settings.reducedMotion);
  const appMode = useUnmaskStore((s) => s.appMode);
  const profile = useUnmaskStore((s) => s.profile);

  useBackNavigation();

  const hydrateFromDatabase = useUnmaskStore((s) => s.hydrateFromDatabase);

  useEffect(() => {
    void hydrateFromDatabase();
    const unsubscribe = subscribeToAuthChanges((user) => {
      if (user) {
        const handleAuthenticatedUser = async () => {
          const pendingRaw = sessionStorage.getItem("unmask_pending_signup");
          let pending: { userId?: string } | null = null;
          try { pending = pendingRaw ? JSON.parse(pendingRaw) : null; } catch { pending = null; }

          if (pending?.userId === user.id && user.email_confirmed_at) {
            useUnmaskStore.setState({ isAuthenticated: true, currentUser: user });
            useUnmaskStore.getState().setAuthModalOpen(true, "signup_location");
            return;
          }

          const onboardingComplete = await getOnboardingCompleted(user.id);
          if (!onboardingComplete) {
            const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
            useUnmaskStore.setState({
              isAuthenticated: true,
              currentUser: user,
              authModalOpen: true,
              authModalStep: "signup_location",
              profile: {
                ...useUnmaskStore.getState().profile,
                id: user.id,
                displayName: String(metadata.full_name ?? metadata.name ?? user.email?.split("@")[0] ?? ""),
                handle: String(metadata.handle ?? user.email?.split("@")[0] ?? "").replace(/[^a-zA-Z0-9_]/g, "").toLowerCase(),
                avatarUrl: String(metadata.avatar_url ?? metadata.picture ?? ""),
              },
            });
            return;
          }

          await hydrateFromDatabase();
        };
        void handleAuthenticatedUser();
      } else {
        useUnmaskStore.setState({
          isAuthenticated: false,
          currentUser: null,
          profile: {
            id: "",
            displayName: "",
            handle: "",
            bio: "",
            skinType: "",
            location: "",
            avatarUrl: "",
            isCreator: false,
          },
          moments: [],
          questions: [],
        });
      }
    });
    return unsubscribe;
  }, [hydrateFromDatabase]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", themeMode === "dark");
    root.style.colorScheme = themeMode;
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.classList.toggle("reduced-motion", reducedMotion);
  }, [reducedMotion]);

  const isCreatorMode = appMode === "creator" && !!profile.isCreator;

  return (
    <>
      {isCreatorMode ? (
        <CreatorStudioPage />
      ) : (
        <AppShell>
          <KeepAliveTabs />
        </AppShell>
      )}
    </>
  );
}

export function App() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname : "/",
  );

  useEffect(() => {
    const syncPath = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", syncPath);
    return () => window.removeEventListener("popstate", syncPath);
  }, []);

  const navigateToPath = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
    setPathname(nextPath);
  }, []);

  return isAdminPath(pathname) ? (
    <AdminDashboard onExitAdmin={() => navigateToPath("/")} />
  ) : (
    <ConsumerApp />
  );
}

export default App;
