import { useEffect } from "react";
import { GlobalSheets } from "@/components/sheets/GlobalSheets";
import { AppShell } from "@/components/shell/AppShell";
import { ContextViewRenderer } from "@/components/views/ContextViews";
import { DiscoverPage } from "@/pages/DiscoverPage";
import { HomePage } from "@/pages/HomePage";
import { ProfilePage } from "@/pages/ProfilePage";
import { RitualPage } from "@/pages/RitualPage";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function App() {
  const route = useUnmaskStore((s) => s.route);
  const contextStack = useUnmaskStore((s) => s.contextStack);
  const themeMode = useUnmaskStore((s) => s.themeMode);
  const reducedMotion = useUnmaskStore((s) => s.settings.reducedMotion);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", themeMode === "dark");
    root.style.colorScheme = themeMode;
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.classList.toggle("reduced-motion", reducedMotion);
  }, [reducedMotion]);

  const topContext =
    contextStack.length > 0 ? contextStack[contextStack.length - 1] : null;

  return (
    <>
      <AppShell>
        {topContext ? (
          <ContextViewRenderer view={topContext} />
        ) : (
          <>
            {route === "home" ? <HomePage /> : null}
            {route === "discover" ? <DiscoverPage /> : null}
            {route === "ritual" ? <RitualPage /> : null}
            {route === "profile" ? <ProfilePage /> : null}
          </>
        )}
      </AppShell>
      <GlobalSheets />
    </>
  );
}

export default App;
