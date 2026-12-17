import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ModuleGuard } from "@/components/shared/module-guard";
import { RolesView } from "@/features/roles/components/roles-view";
import { PERMISSIONS } from "@/lib/permissions";
import { getCurrentActor } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Roles & Permissions",
};

async function RolesContent() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }

  return (
    <RolesView
      currentRoleName={actor.role.name}
      permissions={actor.permissions}
    />
  );
}

export default function RolesPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.ROLES_VIEW}>
      <RolesContent />
    </ModuleGuard>
  );
}
