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
import { subscribeToAuthChanges } from "@/services/authClient";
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
        void hydrateFromDatabase();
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
      <NotificationsPage />
      <CreatorProfileOverlay />
      <GlobalSheets />
      <ReportContentSheet />
      <AuthModal />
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
