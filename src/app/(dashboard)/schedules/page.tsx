import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ModuleGuard } from "@/components/shared/module-guard";
import { SchedulesView } from "@/features/schedules/components/schedules-view";
import { PERMISSIONS } from "@/lib/permissions";
import { getCurrentActor } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Schedules",
};

async function SchedulesContent() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }

  return <SchedulesView permissions={actor.permissions} />;
}

export default function SchedulesPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.SCHEDULES_VIEW}>
      <SchedulesContent />
    </ModuleGuard>
  );
}
