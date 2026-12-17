import { auditLogQuerySchema } from "@/features/audit-logs/schemas";
import { PERMISSIONS } from "@/lib/permissions";
import { requirePermission } from "@/server/auth/session";
import {
  okResponse,
  parseOrThrow,
  toErrorResponse,
} from "@/server/errors/app-error";
import { listAuditLogs } from "@/server/services/audit-query.service";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.AUDIT_LOGS_VIEW);

    const { searchParams } = new URL(request.url);
    const query = parseOrThrow(auditLogQuerySchema, {
      search: searchParams.get("search") ?? undefined,
      module: searchParams.get("module") ?? undefined,
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    });

    const data = await listAuditLogs(query);
    return okResponse(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}
