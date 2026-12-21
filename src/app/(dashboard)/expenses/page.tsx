import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ModuleGuard } from "@/components/shared/module-guard";
import { ExpensesView } from "@/features/expenses/components/expenses-view";
import { PERMISSIONS } from "@/lib/permissions";
import { getCurrentActor } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Expenses",
};

async function ExpensesContent() {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }

  return <ExpensesView permissions={actor.permissions} />;
}

export default function ExpensesPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.EXPENSES_VIEW}>
      <ExpensesContent />
    </ModuleGuard>
  );
}
