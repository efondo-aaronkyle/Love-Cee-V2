import type { Metadata } from "next";
import { ModuleGuard } from "@/components/shared/module-guard";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Roles & Permissions",
};

export default function RolesPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.ROLES_VIEW}>
      <ModulePlaceholder
        title="Roles & Permissions"
        description="Configure role permission matrices across Love.cee modules."
        phaseLabel="Phase 6"
        scopeNote="Role CRUD and live permission matrix administration will be implemented in Phase 6."
      />
    </ModuleGuard>
  );
}
