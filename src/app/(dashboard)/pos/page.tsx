import type { Metadata } from "next";
import { ModuleGuard } from "@/components/shared/module-guard";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Point of Sale",
};

export default function PosPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.ORDERS_CREATE}>
      <ModulePlaceholder
        title="Point of Sale"
        description="Fast counter product grid, instant cart math, atomic stock deduction, and thermal receipts."
        phaseLabel="Phase 4"
        scopeNote="Authentication, session tracking, and RBAC permission guards are active. The full POS counter grid, Zustand cart, checkout modal, and printable receipts arrive next in Phase 4."
      />
    </ModuleGuard>
  );
}
