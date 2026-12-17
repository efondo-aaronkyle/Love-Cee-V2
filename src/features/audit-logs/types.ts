export interface AuditLogItem {
  id: number;
  userId: number | null;
  actorName: string | null;
  actorUsername: string | null;
  module: string;
  action: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface AuditLogListResponse {
  items: AuditLogItem[];
  summary: {
    totalMatching: number;
    todayEvents: number;
    authEvents: number;
    operationalEvents: number;
  };
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}
