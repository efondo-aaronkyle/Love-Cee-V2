"use client";

import { useQuery } from "@tanstack/react-query";
import type { CookieBoxListResponse } from "@/features/cookie-boxes/types";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export function useActiveCookieBoxes() {
  return useQuery({
    queryKey: queryKeys.cookieBoxes.list({ status: "active" }),
    queryFn: () =>
      apiFetch<CookieBoxListResponse>("/api/cookie-boxes?status=active"),
    staleTime: 30_000,
  });
}
