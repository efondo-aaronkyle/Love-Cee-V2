import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ModuleGuard } from "@/components/shared/module-guard";
import { InventoryView } from "@/features/inventory/components/inventory-view";
import { PERMISSIONS } from "@/lib/permissions";
import { getCurrentActor } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Inventory",
};

async function InventoryContent() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }

  return <InventoryView permissions={actor.permissions} />;
}

export default function InventoryPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.PRODUCTS_VIEW}>
      <InventoryContent />
    </ModuleGuard>
  );
}
