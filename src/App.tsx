import { Suspense, lazy, useCallback, useEffect, useState } from "react";
const AdminDashboard = lazy(() => import("@/admin/AdminDashboard").then((m) => ({ default: m.AdminDashboard })));
import { CreatorProfileOverlay } from "@/components/navigation/CreatorProfileOverlay";
import { KeepAliveTabs } from "@/components/navigation/KeepAliveTabs";
import { ReportContentSheet } from "@/components/sheets/ReportContentSheet";
import { AppShell } from "@/components/shell/AppShell";
import { useBackNavigation } from "@/navigation/useBackNavigation";
import { useDeepLinks } from "@/navigation/useDeepLinks";
const CreatorStudioPage = lazy(() => import("@/pages/CreatorStudioPage").then((m) => ({ default: m.CreatorStudioPage })));
import { NotificationsPage } from "@/pages/NotificationsPage";
import { getOnboardingCompleted, subscribeToAuthChanges } from "@/services/authClient";
import { UnmaskMotionProvider } from "@/components/motion";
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
  useDeepLinks();

  const hydrateFromDatabase = useUnmaskStore((s) => s.hydrateFromDatabase);

  useEffect(() => {
    let cancelled = false;

    const handleAuthUser = async (user: import("@supabase/supabase-js").User | null) => {
      if (cancelled) return;

      if (!user) {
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
          shelf: [],
          routines: [],
          moments: [],
          questions: [],
        });
        void useUnmaskStore.getState().refreshCommunityFeed(1).catch(() => undefined);
        return;
      }

      const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
      const fallbackName = String(metadata.full_name ?? metadata.name ?? user.email?.split("@")[0] ?? "");
      const fallbackHandle = String(metadata.handle ?? user.email?.split("@")[0] ?? "")
        .replace(/[^a-zA-Z0-9_]/g, "")
        .toLowerCase();

      // Establish the authenticated UI immediately. Profile/database hydration is
      // deliberately best-effort so a profile-row problem can never log the user out.
      useUnmaskStore.setState({
        isAuthenticated: true,
        currentUser: user,
        profile: {
          ...useUnmaskStore.getState().profile,
          id: user.id,
          displayName: fallbackName,
          handle: fallbackHandle,
          avatarUrl: String(metadata.avatar_url ?? metadata.picture ?? ""),
        },
      });

      void useUnmaskStore.getState().refreshCommunityFeed(1).catch(() => undefined);
      try {
        await hydrateFromDatabase();
      } catch (error) {
        console.error("Authenticated hydration failed; keeping Auth session active.", error);
      }

      if (cancelled) return;

      try {
        const onboardingComplete =
          metadata.onboarding_completed === true || (await getOnboardingCompleted(user.id));

        if (!onboardingComplete && user.email_confirmed_at) {
          useUnmaskStore.setState({
            isAuthenticated: true,
            currentUser: user,
            authModalOpen: true,
            authModalStep: "signup_location",
          });
        } else {
          useUnmaskStore.setState({
            isAuthenticated: true,
            currentUser: user,
            authModalOpen: false,
          });
        }
      } catch (error) {
        console.error("Unable to resolve onboarding state; leaving user signed in.", error);
        useUnmaskStore.setState({
          isAuthenticated: true,
          currentUser: user,
          authModalOpen: false,
        });
      }
    };

    const unsubscribe = subscribeToAuthChanges((user) => {
      void handleAuthUser(user);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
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
    <UnmaskMotionProvider>
      {isCreatorMode ? (
        <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}><CreatorStudioPage /></Suspense>
      ) : (
        <AppShell>
          <KeepAliveTabs />
        </AppShell>
      )}
      <CreatorProfileOverlay />
      <NotificationsPage />
    </UnmaskMotionProvider>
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
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}><AdminDashboard onExitAdmin={() => navigateToPath("/")} /></Suspense>
  ) : (
    <ConsumerApp />
  );
}

export default App;
