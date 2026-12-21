"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  AdjustStockInput,
  CreateCategoryInput,
  CreateProductInput,
  ProductStatusFilter,
  UpdateCategoryInput,
  UpdateProductInput,
} from "@/features/inventory/schemas";
import type {
  CategoryOption,
  ProductItem,
  ProductListResponse,
} from "@/features/inventory/types";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export interface ProductFilterState {
  search: string;
  categoryId: string;
  status: ProductStatusFilter;
}

function invalidateInventoryQueries(queryClient: QueryClient): Promise<void[]> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.products.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.lowStock.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reports.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all }),
  ]);
}

function invalidateCategoryQueries(queryClient: QueryClient): Promise<void[]> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.categories.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.products.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all }),
  ]);
}

export function useCategories(options?: {
  includeInactive?: boolean;
  enabled?: boolean;
}) {
  const includeInactive = options?.includeInactive ?? false;
  return useQuery({
    queryKey: queryKeys.categories.list(includeInactive),
    queryFn: async () => {
      const url = includeInactive
        ? "/api/categories?includeInactive=true"
        : "/api/categories";
      const data = await apiFetch<{ items: CategoryOption[] }>(url);
      return data.items;
    },
    staleTime: 60_000,
    enabled: options?.enabled ?? true,
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCategoryInput) =>
      apiFetch<{ category: CategoryOption }>("/api/categories", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await invalidateCategoryQueries(queryClient);
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateCategoryInput }) =>
      apiFetch<{ category: CategoryOption }>(`/api/categories/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await invalidateCategoryQueries(queryClient);
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ deleted: boolean }>(`/api/categories/${id}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await invalidateCategoryQueries(queryClient);
    },
  });
}

export function useProducts(filters: ProductFilterState) {
  return useQuery({
    queryKey: queryKeys.products.list({
      search: filters.search,
      categoryId: filters.categoryId,
      status: filters.status,
    }),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.search.trim()) {
        params.set("search", filters.search.trim());
      }
      if (filters.categoryId && filters.categoryId !== "all") {
        params.set("categoryId", filters.categoryId);
      }
      params.set("status", filters.status);

      return apiFetch<ProductListResponse>(
        `/api/products?${params.toString()}`,
      );
    },
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProductInput) =>
      apiFetch<{ product: ProductItem }>("/api/products", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await invalidateInventoryQueries(queryClient);
    },
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateProductInput }) =>
      apiFetch<{ product: ProductItem }>(`/api/products/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await invalidateInventoryQueries(queryClient);
    },
  });
}

export function useAdjustStock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: AdjustStockInput }) =>
      apiFetch<{ product: ProductItem }>(`/api/products/${id}/stock`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await invalidateInventoryQueries(queryClient);
    },
  });
}

export function useArchiveProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ product: ProductItem }>(`/api/products/${id}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await invalidateInventoryQueries(queryClient);
    },
  });
}
