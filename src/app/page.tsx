import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getDefaultRouteForPermissions } from "@/lib/navigation";
import { getCurrentActor } from "@/server/auth/session";

async function RootRedirect(): Promise<never> {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }
  redirect(getDefaultRouteForPermissions(actor.permissions));
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Loading Love Cee workspace…
        </div>
      }
    >
      <RootRedirect />
    </Suspense>
  );
}
