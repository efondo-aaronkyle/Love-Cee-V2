"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { DateRangeValue } from "@/components/shared/date-range-filter";
import type {
  DashboardSummaryResponse,
  InventoryValuationReportResponse,
  OrderHistoryResponse,
  ProductPerformanceReportResponse,
  SalesReportResponse,
} from "@/features/orders/types";
import type { ReceiptOrder } from "@/features/pos/types";
import { apiFetch } from "@/lib/api-client";
import {
  POST_CHECKOUT_INVALIDATION_KEYS,
  queryKeys,
} from "@/lib/query-keys";

function buildRangeParams(range: DateRangeValue): URLSearchParams {
  const params = new URLSearchParams();
  if (range.from) params.set("from", range.from);
  if (range.to) params.set("to", range.to);
  return params;
}

export function useDashboardSummary(range: DateRangeValue) {
  return useQuery({
    queryKey: queryKeys.dashboard.summary({
      from: range.from,
      to: range.to,
    }),
    placeholderData: keepPreviousData,
    queryFn: () => {
      const params = buildRangeParams(range);
      const qs = params.toString();
      return apiFetch<DashboardSummaryResponse>(
        qs ? `/api/dashboard?${qs}` : "/api/dashboard",
      );
    },
  });
}

export interface OrderHistoryFilters {
  search: string;
  status: "all" | "completed" | "voided";
  paymentMethod: "all" | "cash" | "gcash" | "card";
  from: string;
  to: string;
  page: number;
  pageSize: number;
}

export function useOrderHistory(filters: OrderHistoryFilters) {
  return useQuery({
    queryKey: queryKeys.orders.list({
      search: filters.search,
      status: filters.status,
      paymentMethod: filters.paymentMethod,
      from: filters.from,
      to: filters.to,
      page: filters.page,
      pageSize: filters.pageSize,
    }),
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters.search.trim()) params.set("search", filters.search.trim());
      params.set("status", filters.status);
      params.set("paymentMethod", filters.paymentMethod);
      if (filters.from) params.set("from", filters.from);
      if (filters.to) params.set("to", filters.to);
      params.set("page", String(filters.page));
      params.set("pageSize", String(filters.pageSize));
      return apiFetch<OrderHistoryResponse>(`/api/orders?${params.toString()}`);
    },
  });
}

export function useVoidOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: number; reason: string }) =>
      apiFetch<{ receipt: ReceiptOrder }>(`/api/orders/${orderId}/void`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      }),
    onSuccess: async () => {
      await Promise.all(
        POST_CHECKOUT_INVALIDATION_KEYS.map((key) =>
          queryClient.invalidateQueries({ queryKey: key }),
        ),
      );
    },
  });
}

export function useSalesReport(range: DateRangeValue, enabled = true) {
  return useQuery({
    queryKey: queryKeys.reports.byType("sales", {
      from: range.from,
      to: range.to,
    }),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params = buildRangeParams(range);
      params.set("type", "sales");
      const data = await apiFetch<{
        type: "sales";
        report: SalesReportResponse;
      }>(`/api/reports?${params.toString()}`);
      return data.report;
    },
  });
}

export function useProductPerformanceReport(
  range: DateRangeValue,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.reports.byType("products", {
      from: range.from,
      to: range.to,
    }),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params = buildRangeParams(range);
      params.set("type", "products");
      const data = await apiFetch<{
        type: "products";
        report: ProductPerformanceReportResponse;
      }>(`/api/reports?${params.toString()}`);
      return data.report;
    },
  });
}

export function useInventoryValuationReport(enabled = true) {
  return useQuery({
    queryKey: queryKeys.reports.byType("inventory"),
    enabled,
    queryFn: async () => {
      const data = await apiFetch<{
        type: "inventory";
        report: InventoryValuationReportResponse;
      }>("/api/reports?type=inventory");
      return data.report;
    },
  });
}
