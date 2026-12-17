"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProductListResponse } from "@/features/inventory/types";
import type { CreateOrderInput } from "@/features/pos/schemas";
import type { CheckoutResponse } from "@/features/pos/types";
import { apiFetch } from "@/lib/api-client";
import {
  POST_CHECKOUT_INVALIDATION_KEYS,
  queryKeys,
} from "@/lib/query-keys";

export function usePosProducts() {
  return useQuery({
    queryKey: queryKeys.products.list({ scope: "pos", status: "active" }),
    queryFn: () =>
      apiFetch<ProductListResponse>("/api/products?status=active"),
    staleTime: 10_000,
  });
}

export function useCheckoutOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateOrderInput) =>
      apiFetch<CheckoutResponse>("/api/orders", {
        method: "POST",
        body: JSON.stringify(input),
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
