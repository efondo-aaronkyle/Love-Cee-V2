import type { Metadata } from "next";
import { ModuleGuard } from "@/components/shared/module-guard";
import { AuditLogsView } from "@/features/audit-logs/components/audit-logs-view";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Audit Logs",
};

export default function AuditLogsPage() {
  return (
    <ModuleGuard permission={PERMISSIONS.AUDIT_LOGS_VIEW}>
      <AuditLogsView />
    </ModuleGuard>
  );
}
