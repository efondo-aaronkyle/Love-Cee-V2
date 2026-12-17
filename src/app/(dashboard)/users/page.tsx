import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ModuleGuard } from "@/components/shared/module-guard";
import { UsersView } from "@/features/users/components/users-view";
import { PERMISSIONS } from "@/lib/permissions";
import { getCurrentActor } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Users",
};

async function UsersContent() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }

  return (
    <UsersView
      currentUserId={actor.id}
      currentRoleName={actor.role.name}
      permissions={actor.permissions}
    />
  );
}

export default function UsersPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.USERS_VIEW}>
      <UsersContent />
    </ModuleGuard>
  );
}
