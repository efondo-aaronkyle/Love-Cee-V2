"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { ReceiptOrder } from "@/features/pos/types";
import type {
  CreateScheduleInput,
  ScheduleEventTypeFilter,
  ScheduleStatus,
  ScheduleStatusFilter,
  UpdateScheduleInput,
} from "@/features/schedules/schemas";
import type {
  NotificationCenterResponse,
  ScheduleItem,
  ScheduleListResponse,
} from "@/features/schedules/types";
import { apiFetch } from "@/lib/api-client";
import {
  POST_CHECKOUT_INVALIDATION_KEYS,
  queryKeys,
} from "@/lib/query-keys";

export interface ScheduleFilterState {
  search: string;
  eventType: ScheduleEventTypeFilter;
  status: ScheduleStatusFilter;
  date: string;
}

function invalidateScheduleQueries(queryClient: QueryClient): Promise<void[]> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.schedules.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all }),
  ]);
}

export function useSchedules(filters: ScheduleFilterState) {
  return useQuery({
    queryKey: queryKeys.schedules.list({
      search: filters.search,
      eventType: filters.eventType,
      status: filters.status,
      date: filters.date,
    }),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search.trim()) params.set("search", filters.search.trim());
      if (filters.eventType !== "all") params.set("eventType", filters.eventType);
      params.set("status", filters.status);
      if (filters.date) params.set("date", filters.date);

      return apiFetch<ScheduleListResponse>(
        `/api/schedules?${params.toString()}`,
      );
    },
    placeholderData: keepPreviousData,
  });
}

export function useCreateSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateScheduleInput) =>
      apiFetch<{ schedule: ScheduleItem }>("/api/schedules", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await invalidateScheduleQueries(queryClient);
    },
  });
}

export function useUpdateSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateScheduleInput }) =>
      apiFetch<{ schedule: ScheduleItem }>(`/api/schedules/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await invalidateScheduleQueries(queryClient);
    },
  });
}

export function useUpdateScheduleStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: ScheduleStatus }) =>
      apiFetch<{
        schedule: ScheduleItem;
        createdOrderReceipt: ReceiptOrder | null;
      }>(`/api/schedules/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: async (data) => {
      await invalidateScheduleQueries(queryClient);
      if (data.createdOrderReceipt) {
        await Promise.all(
          POST_CHECKOUT_INVALIDATION_KEYS.map((key) =>
            queryClient.invalidateQueries({ queryKey: key }),
          ),
        );
      }
    },
  });
}

export function useDeleteSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ deleted: boolean }>(`/api/schedules/${id}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await invalidateScheduleQueries(queryClient);
    },
  });
}

export function useNotificationCenter(enabled = true) {
  return useQuery({
    queryKey: queryKeys.notifications.all,
    queryFn: () => apiFetch<NotificationCenterResponse>("/api/notifications"),
    enabled,
    refetchInterval: 60_000,
  });
}
