import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getDefaultRouteForPermissions } from "@/lib/navigation";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import { getCurrentActor } from "@/server/auth/session";
import { Skeleton } from "@/components/ui/skeleton";
import { AccessDeniedState } from "./access-denied-state";
import { StatCardSkeleton } from "./skeleton-patterns";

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
    <div aria-busy="true" className="space-y-6">
      <div className="space-y-2 border-b border-border pb-5">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <StatCardSkeleton key={idx} />
        ))}
      </div>
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-1/4" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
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
