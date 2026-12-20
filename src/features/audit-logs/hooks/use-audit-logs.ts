"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { AuditModuleFilter } from "@/features/audit-logs/schemas";
import type { AuditLogListResponse } from "@/features/audit-logs/types";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export interface AuditLogFilterState {
  search: string;
  module: AuditModuleFilter;
  from: string;
  to: string;
  page: number;
  pageSize: number;
}

export function useAuditLogs(filters: AuditLogFilterState) {
  return useQuery({
    queryKey: queryKeys.auditLogs.list({
      search: filters.search,
      module: filters.module,
      from: filters.from,
      to: filters.to,
      page: filters.page,
      pageSize: filters.pageSize,
    }),
    placeholderData: keepPreviousData,
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters.search.trim()) params.set("search", filters.search.trim());
      params.set("module", filters.module);
      if (filters.from) params.set("from", filters.from);
      if (filters.to) params.set("to", filters.to);
      params.set("page", String(filters.page));
      params.set("pageSize", String(filters.pageSize));
      return apiFetch<AuditLogListResponse>(
        `/api/audit-logs?${params.toString()}`,
      );
    },
  });
}
