import type { Metadata } from "next";
import { ModuleGuard } from "@/components/shared/module-guard";
import { ReportsView } from "@/features/reports/components/reports-view";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Reports",
};

export default function ReportsPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.REPORTS_VIEW}>
      <ReportsView />
    </ModuleGuard>
  );
}
