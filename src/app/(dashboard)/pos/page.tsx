import type { Metadata } from "next";
import { ModuleGuard } from "@/components/shared/module-guard";
import { PosView } from "@/features/pos/components/pos-view";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Point of Sale",
};

export default function PosPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.ORDERS_CREATE}>
      <PosView />
    </ModuleGuard>
  );
}
