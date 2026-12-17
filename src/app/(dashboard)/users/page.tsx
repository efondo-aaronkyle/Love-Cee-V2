import type { Metadata } from "next";
import { ModuleGuard } from "@/components/shared/module-guard";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Users",
};

export default function UsersPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.USERS_VIEW}>
      <ModulePlaceholder
        title="Staff Users"
        description="Create staff accounts, assign roles, and manage active status."
        phaseLabel="Phase 6"
        scopeNote="User CRUD and superadmin privilege-escalation protections will be implemented in Phase 6."
      />
    </ModuleGuard>
  );
}
