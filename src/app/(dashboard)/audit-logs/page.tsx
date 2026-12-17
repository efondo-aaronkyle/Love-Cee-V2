import type { Metadata } from "next";
import { ModuleGuard } from "@/components/shared/module-guard";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Audit Logs",
};

export default function AuditLogsPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.AUDIT_LOGS_VIEW}>
      <ModulePlaceholder
        title="Audit Logs"
        description="Immutable record of staff sign-ins, catalog edits, orders, and access changes."
        phaseLabel="Phase 6"
        scopeNote="Login and logout audit events are already being recorded into MySQL. The searchable Audit Logs table and metrics arrive in Phase 6."
      />
    </ModuleGuard>
  );
}
