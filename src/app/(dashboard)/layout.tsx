import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shared/app-shell";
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

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen w-full bg-background">
      <div className="hidden w-64 shrink-0 border-r border-border bg-sidebar p-4 lg:block">
        <Skeleton className="mb-6 h-10 w-36" />
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
      <div className="flex flex-1 flex-col">
        <div className="flex h-16 items-center justify-end gap-3 border-b border-border bg-card px-6">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="p-6">
          <Skeleton className="h-8 w-56" />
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
