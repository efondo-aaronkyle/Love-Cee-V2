import type { Metadata } from "next";
import { ModuleGuard } from "@/components/shared/module-guard";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.DASHBOARD_VIEW}>
      <ModulePlaceholder
        title="Sales Dashboard"
        description="Timezone-accurate revenue KPIs, top-selling bakery items, and order history."
        phaseLabel="Phase 5"
        scopeNote="Sales metrics, trend charts, and paginated order history with date filters will be implemented in Phase 5."
      />
    </ModuleGuard>
  );
}
