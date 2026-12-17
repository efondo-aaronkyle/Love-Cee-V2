import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getDefaultRouteForPermissions } from "@/lib/navigation";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import { getCurrentActor } from "@/server/auth/session";
import { Skeleton } from "@/components/ui/skeleton";
import { AccessDeniedState } from "./access-denied-state";

interface ModuleGuardProps {
  permission: PermissionKey;
  children: ReactNode;
}

async function ModuleGuardContent({ permission, children }: ModuleGuardProps) {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }

  if (!hasPermission(actor.permissions, permission)) {
    return (
      <AccessDeniedState
        requiredPermission={permission}
        fallbackHref={getDefaultRouteForPermissions(actor.permissions)}
      />
    );
  }

  return <>{children}</>;
}

function ModuleGuardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2 border-b border-border pb-5">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
    </div>
  );
}

/**
 * Server-side route permission guard wrapped in Suspense for Next.js 16 Cache Components.
 */
export function ModuleGuard({ permission, children }: ModuleGuardProps) {
  return (
    <Suspense fallback={<ModuleGuardSkeleton />}>
      <ModuleGuardContent permission={permission}>{children}</ModuleGuardContent>
    </Suspense>
  );
}
