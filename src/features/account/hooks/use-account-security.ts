"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
} from "@simplewebauthn/browser";
import type { ChangePasswordInput } from "@/features/account/schemas";
import type {
  AccountSecurityOverview,
  PasskeyItem,
  TotpSetupPayload,
} from "@/features/account/types";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export function useAccountSecurity() {
  return useQuery({
    queryKey: queryKeys.account.security(),
    queryFn: () => apiFetch<AccountSecurityOverview>("/api/auth/security"),
  });
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ChangePasswordInput) =>
      apiFetch<{ revokedOtherSessions: boolean }>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.account.security() });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all });
    },
  });
}

export function useBeginTotpSetup() {
  return useMutation({
    mutationFn: () =>
      apiFetch<TotpSetupPayload>("/api/auth/mfa/totp/setup", {
        method: "POST",
      }),
  });
}

export function useEnableTotp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      apiFetch<{ recoveryCodes: string[] }>("/api/auth/mfa/totp/enable", {
        method: "POST",
        body: JSON.stringify({ code }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.account.security() });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all });
    },
  });
}

export function useDisableTotp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (currentPassword: string) =>
      apiFetch<{ disabled: boolean }>("/api/auth/mfa/totp/disable", {
        method: "POST",
        body: JSON.stringify({ currentPassword }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.account.security() });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all });
    },
  });
}

export function useRegenerateRecoveryCodes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (currentPassword: string) =>
      apiFetch<{ recoveryCodes: string[] }>(
        "/api/auth/mfa/recovery-codes/regenerate",
        {
          method: "POST",
          body: JSON.stringify({ currentPassword }),
        },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.account.security() });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all });
    },
  });
}

export function useRegisterPasskey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { options } = await apiFetch<{
        options: PublicKeyCredentialCreationOptionsJSON;
      }>("/api/auth/passkeys/register/options", {
        method: "POST",
      });

      const attestationResponse = await startRegistration({
        optionsJSON: options,
      });

      return apiFetch<{ passkey: PasskeyItem }>(
        "/api/auth/passkeys/register/verify",
        {
          method: "POST",
          body: JSON.stringify({
            name,
            response: attestationResponse,
          }),
        },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.account.security() });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all });
    },
  });
}

export function useRenamePasskey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      apiFetch<{ passkey: PasskeyItem }>(
        `/api/auth/passkeys/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ name }),
        },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.account.security() });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all });
    },
  });
}

export function useDeletePasskey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(
        `/api/auth/passkeys/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.account.security() });
      queryClient.invalidateQueries({ queryKey: queryKeys.auditLogs.all });
    },
  });
}
