import type { Metadata } from "next";
import { ModuleGuard } from "@/components/shared/module-guard";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Reports",
};

export default function ReportsPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.REPORTS_VIEW}>
      <ModulePlaceholder
        title="Reports"
        description="Sales, product performance, and inventory valuation reports with export support."
        phaseLabel="Phase 5"
        scopeNote="Date-filtered Sales, Product Performance, and Inventory Valuation reports will be built in Phase 5."
      />
    </ModuleGuard>
  );
}
