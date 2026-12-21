"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  CreateExpenseInput,
  ExpenseCategoryFilter,
  ExpensePaymentMethodFilter,
  UpdateExpenseInput,
} from "@/features/expenses/schemas";
import type {
  ExpenseItem,
  ExpenseListResponse,
} from "@/features/expenses/types";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export interface ExpenseFilterState {
  search: string;
  category: ExpenseCategoryFilter;
  paymentMethod: ExpensePaymentMethodFilter;
  from: string;
  to: string;
}

function invalidateExpenseQueries(queryClient: QueryClient): Promise<void[]> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.expenses.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reports.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all }),
  ]);
}

export function useExpenses(filters: ExpenseFilterState) {
  return useQuery({
    queryKey: queryKeys.expenses.list({
      search: filters.search,
      category: filters.category,
      paymentMethod: filters.paymentMethod,
      from: filters.from,
      to: filters.to,
    }),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search.trim()) params.set("search", filters.search.trim());
      if (filters.category !== "all") params.set("category", filters.category);
      if (filters.paymentMethod !== "all") {
        params.set("paymentMethod", filters.paymentMethod);
      }
      if (filters.from) params.set("from", filters.from);
      if (filters.to) params.set("to", filters.to);

      return apiFetch<ExpenseListResponse>(
        `/api/expenses?${params.toString()}`,
      );
    },
    placeholderData: keepPreviousData,
  });
}

export function useCreateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateExpenseInput) =>
      apiFetch<{ expense: ExpenseItem }>("/api/expenses", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useUpdateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateExpenseInput }) =>
      apiFetch<{ expense: ExpenseItem }>(`/api/expenses/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useDeleteExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ deleted: boolean }>(`/api/expenses/${id}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}
