import type { ReactNode } from "react";
import { AdminSidebar } from "@/admin/components/AdminSidebar";
import { AdminTopBar } from "@/admin/components/AdminTopBar";

interface AdminLayoutProps {
  children: ReactNode;
  onExitAdmin: () => void;
}

export function AdminLayout({ children, onExitAdmin }: AdminLayoutProps) {
  return (
    <div className="min-h-screen bg-[#0A0607] text-[#F5F3F2] flex flex-col md:flex-row">
      <AdminSidebar onExitAdmin={onExitAdmin} />
      <div className="flex-1 min-w-0 flex flex-col">
        <AdminTopBar onExitAdmin={onExitAdmin} />
        <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 pt-4 pb-12">
          {children}
        </main>
      </div>
    </div>
  );
}
