import type { Metadata } from "next";
import { ModuleGuard } from "@/components/shared/module-guard";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Inventory",
};

export default function InventoryPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.PRODUCTS_VIEW}>
      <ModulePlaceholder
        title="Inventory Management"
        description="Manage bakery products, pricing, low-stock thresholds, and stock adjustments."
        phaseLabel="Phase 3"
        scopeNote="The live Low-Stock Alert monitor in the header is already reading from MySQL. Full product CRUD, TanStack Table catalog, and stock adjustment logging arrive next in Phase 3."
      />
    </ModuleGuard>
  );
}
