import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shared/app-shell";
import { StatCardSkeleton } from "@/components/shared/skeleton-patterns";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentActor } from "@/server/auth/session";

async function AuthenticatedShell({ children }: { children: ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }

  return (
    <AppShell
      user={{
        id: actor.id,
        fullName: actor.fullName,
        username: actor.username,
        email: actor.email,
        role: actor.role,
        permissions: actor.permissions,
      }}
    >
      {children}
    </AppShell>
  );
}

const SIDEBAR_SKELETON_GROUPS = [2, 2, 3] as const;

function ShellSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex h-svh w-full overflow-hidden bg-sidebar"
    >
      {/* Inset crimson sidebar matching AppShell (16rem / w-64) */}
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar p-2 md:flex">
        {/* Brand header */}
        <div className="flex items-center gap-2.5 px-2 py-2.5">
          <Skeleton className="size-8 shrink-0 rounded-full bg-sidebar-foreground/20" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-4 w-20 bg-sidebar-foreground/20" />
            <Skeleton className="h-3 w-24 bg-sidebar-foreground/15" />
          </div>
        </div>

        {/* Grouped navigation items */}
        <div className="mt-2 flex-1 space-y-4 px-2 py-1">
          {SIDEBAR_SKELETON_GROUPS.map((count, groupIndex) => (
            <div key={groupIndex} className="space-y-1.5">
              <Skeleton className="h-3 w-24 bg-sidebar-foreground/15" />
              <div className="space-y-1">
                {Array.from({ length: count }).map((_, itemIndex) => (
                  <div
                    key={itemIndex}
                    className="flex h-10 items-center gap-2.5 rounded-lg px-2.5"
                  >
                    <Skeleton className="size-4 shrink-0 rounded bg-sidebar-foreground/15" />
                    <Skeleton className="h-3.5 w-28 bg-sidebar-foreground/15" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Staff account footer */}
        <div className="mt-auto flex items-center gap-2.5 px-2 py-2.5">
          <Skeleton className="size-8 shrink-0 rounded-full bg-sidebar-foreground/20" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-24 bg-sidebar-foreground/20" />
            <Skeleton className="h-3 w-16 bg-sidebar-foreground/15" />
          </div>
        </div>
      </aside>

      {/* Rounded inset workspace matching SidebarInset */}
      <div className="relative flex min-w-0 flex-1 flex-col bg-background md:m-2 md:ml-0 md:rounded-xl md:border md:border-sidebar-border/40 md:shadow-md">
        {/* Top bar matching AppShell h-14 header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 rounded-t-xl border-b border-border bg-background/95 px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Skeleton className="size-9 rounded-lg" />
            <div className="mr-1 h-4 w-px bg-border" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="size-9 rounded-lg" />
        </header>

        {/* Workspace content matching ModuleGuardSkeleton */}
        <div className="flex w-full flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-4 w-80 max-w-full" />
            </div>
            <Skeleton className="h-10 w-32 rounded-lg" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <StatCardSkeleton key={idx} />
            ))}
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-4"
                >
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-4 w-1/4" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
