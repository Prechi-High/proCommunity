import { AddShelfModal } from "@/components/AddShelfModal";
import { AppHeader } from "@/components/AppHeader";
import { AskModal } from "@/components/AskModal";
import { CreateSheet } from "@/components/CreateSheet";
import { MainNav } from "@/components/MainNav";
import { MomentComposerModal } from "@/components/MomentComposerModal";
import { ProductDetailModal } from "@/components/ProductDetailModal";
import { QuestionDetailModal } from "@/components/QuestionDetailModal";
import { StoryViewer } from "@/components/StoryViewer";
import { CommunityPage } from "@/pages/CommunityPage";
import { HomePage } from "@/pages/HomePage";
import { ProductsShelfPage } from "@/pages/ProductsShelfPage";
import { SearchPage } from "@/pages/SearchPage";
import { UpdatesPage } from "@/pages/UpdatesPage";
import { YouPage } from "@/pages/YouPage";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function App() {
  const route = useUnmaskStore((s) => s.route);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  return (
    <div
      className={`min-h-screen flex justify-center ${
        dark ? "bg-[#050404]" : "bg-[#E8E2DF]"
      }`}
    >
      <div
        className={`w-full max-w-[780px] min-h-screen relative shadow-[0_0_50px_rgba(61,15,21,0.12)] ${
          dark ? "bg-[#0B0909]" : "bg-[#FEF4F2]"
        }`}
      >
        <AppHeader />

        <main>
          {route === "home" ? <HomePage /> : null}
          {route === "search" ? <SearchPage /> : null}
          {route === "community" ? <CommunityPage /> : null}
          {route === "products" ? <ProductsShelfPage /> : null}
          {route === "updates" ? <UpdatesPage /> : null}
          {route === "you" ? <YouPage /> : null}
        </main>

        <MainNav />

        {/* Global Interactive Sheets & Modals */}
        <CreateSheet />
        <MomentComposerModal />
        <AskModal />
        <AddShelfModal />
        <ProductDetailModal />
        <QuestionDetailModal />
        <StoryViewer />
      </div>
    </div>
  );
}

export default App;
