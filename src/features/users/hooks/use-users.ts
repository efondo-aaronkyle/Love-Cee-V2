"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RolesAndPermissionsResponse } from "@/features/roles/types";
import type {
  CreateUserInput,
  UpdateUserInput,
} from "@/features/users/schemas";
import type { StaffUserItem, UserListResponse } from "@/features/users/types";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export interface UserFilterState {
  search: string;
  status: "all" | "active" | "inactive";
}

export function useUsers(filters: UserFilterState) {
  return useQuery({
    queryKey: queryKeys.users.list({
      search: filters.search,
      status: filters.status,
    }),
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters.search.trim()) params.set("search", filters.search.trim());
      params.set("status", filters.status);
      return apiFetch<UserListResponse>(`/api/users?${params.toString()}`);
    },
  });
}

export function useRolesCatalog(enabled = true) {
  return useQuery({
    queryKey: queryKeys.roles.list(),
    enabled,
    queryFn: () => apiFetch<RolesAndPermissionsResponse>("/api/roles"),
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateUserInput) =>
      apiFetch<{ user: StaffUserItem }>("/api/users", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.roles.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all }),
      ]);
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: UpdateUserInput }) =>
      apiFetch<{ user: StaffUserItem }>(`/api/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.roles.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all }),
      ]);
    },
  });
}

export function useDeactivateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<{ user: StaffUserItem }>(`/api/users/${id}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.roles.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all }),
      ]);
    },
  });
}
