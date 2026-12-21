"use client";

import { ShieldAlert, ShieldCheck } from "lucide-react";
import {
  AnimatedContent,
  PAGE_ENTRANCE_PROPS,
} from "@/components/reactbits/animated-content";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccountSecurity } from "@/features/account/hooks/use-account-security";
import type { AuthUser } from "@/features/auth/types";
import { AuthenticatorCard } from "./authenticator-card";
import { ChangePasswordCard } from "./change-password-card";
import { PasskeysCard } from "./passkeys-card";

interface AccountSecurityViewProps {
  user: AuthUser;
}

export function AccountSecurityView({ user }: AccountSecurityViewProps) {
  const securityQuery = useAccountSecurity();
  const security = securityQuery.data;

  const hasMfa = Boolean(
    security && (security.totpEnabled || security.passkeys.length > 0),
  );

  return (
    <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-6">
      <PageHeader
        title="Account & Security"
        description="Manage your password and extra sign-in protection."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 sm:flex">
              <span className="text-xs font-medium text-foreground">
                {user.fullName}
              </span>
              <Badge className="bg-accent text-[11px] font-medium text-accent-foreground hover:bg-accent">
                {user.role.displayName}
              </Badge>
            </div>

            {securityQuery.isLoading ? (
              <Skeleton className="h-8 w-36 rounded-full" />
            ) : hasMfa ? (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-status-healthy/30 bg-status-healthy/10 px-3 py-1.5 text-xs font-semibold text-status-healthy">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Extra Security On
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-status-low/30 bg-status-low/10 px-3 py-1.5 text-xs font-semibold text-status-low">
                <ShieldAlert className="size-3.5" aria-hidden="true" />
                Password Only
              </div>
            )}
          </div>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* Left: Password */}
        <ChangePasswordCard />

        {/* Right: Extra Sign-In Protection (Authenticator App + Passkeys) */}
        <section
          aria-label="Extra sign-in protection"
          className="rounded-xl border border-border bg-card p-5 sm:p-6"
        >
          <div className="mb-5">
            <h2 className="font-heading text-base font-semibold text-foreground">
              Extra Sign-In Protection
            </h2>
            <p className="text-sm text-muted-foreground">
              Add a second step when signing in so only you can access your
              account.
            </p>
          </div>

          {securityQuery.isError ? (
            <ErrorState
              message={
                securityQuery.error instanceof Error
                  ? securityQuery.error.message
                  : "Could not load your security settings."
              }
              onRetry={() => securityQuery.refetch()}
            />
          ) : securityQuery.isLoading || !security ? (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-32 w-full rounded-lg" />
            </div>
          ) : (
            <div className="divide-y divide-border">
              <div className="pb-5">
                <AuthenticatorCard
                  totpEnabled={security.totpEnabled}
                  remainingRecoveryCodes={security.remainingRecoveryCodes}
                />
              </div>
              <div className="pt-5">
                <PasskeysCard passkeys={security.passkeys} />
              </div>
            </div>
          )}
        </section>
      </div>
    </AnimatedContent>
  );
}
