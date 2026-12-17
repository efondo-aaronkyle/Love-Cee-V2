import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ModuleGuard } from "@/components/shared/module-guard";
import { DashboardView } from "@/features/dashboard/components/dashboard-view";
import { PERMISSIONS } from "@/lib/permissions";
import { getCurrentActor } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Dashboard",
};

async function DashboardContent() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }
  return <DashboardView permissions={actor.permissions} />;
}

export default function DashboardPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.DASHBOARD_VIEW}>
      <DashboardContent />
    </ModuleGuard>
  );
}
