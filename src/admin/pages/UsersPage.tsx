import { Users } from "lucide-react";
import { EmptyTablePage } from "@/admin/components/EmptyTablePage";

export function UsersPage() {
  return <EmptyTablePage sectionId="users" icon={Users} />;
}
