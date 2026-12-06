import { useEffect } from "react";
import { AdminLayout } from "@/admin/components/AdminLayout";
import { AppealsPage } from "@/admin/pages/AppealsPage";
import { BrandsPage } from "@/admin/pages/BrandsPage";
import { ContentPage } from "@/admin/pages/ContentPage";
import { CreatorsPage } from "@/admin/pages/CreatorsPage";
import { OverviewPage } from "@/admin/pages/OverviewPage";
import { ReportsPage } from "@/admin/pages/ReportsPage";
import { SettingsPage } from "@/admin/pages/SettingsPage";
import { UsersPage } from "@/admin/pages/UsersPage";
import {
  parseAdminSectionFromPath,
  useAdminStore,
} from "@/admin/store/useAdminStore";

interface AdminDashboardProps {
  onExitAdmin: () => void;
}

export function AdminDashboard({ onExitAdmin }: AdminDashboardProps) {
  const activeSection = useAdminStore((s) => s.activeSection);
  const setActiveSection = useAdminStore((s) => s.setActiveSection);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  }, []);

  useEffect(() => {
    const initialSection = parseAdminSectionFromPath(window.location.pathname);
    if (useAdminStore.getState().activeSection !== initialSection) {
      setActiveSection(initialSection, { syncUrl: false });
    }

    const handlePopState = () => {
      if (window.location.pathname.startsWith("/admin")) {
        const nextSection = parseAdminSectionFromPath(window.location.pathname);
        setActiveSection(nextSection, { syncUrl: false });
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [setActiveSection]);

  const renderPage = () => {
    switch (activeSection) {
      case "overview":
        return <OverviewPage />;
      case "users":
        return <UsersPage />;
      case "creators":
        return <CreatorsPage />;
      case "brands":
        return <BrandsPage />;
      case "content":
        return <ContentPage />;
      case "reports":
        return <ReportsPage />;
      case "appeals":
        return <AppealsPage />;
      case "settings":
        return <SettingsPage />;
    }
  };

  return <AdminLayout onExitAdmin={onExitAdmin}>{renderPage()}</AdminLayout>;
}
