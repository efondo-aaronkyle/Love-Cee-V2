import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/components/login-form";
import { getDefaultRouteForPermissions } from "@/lib/navigation";
import { getCurrentActor } from "@/server/auth/session";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Sign In",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

async function LoginGate({ searchParams }: LoginPageProps) {
  const actor = await getCurrentActor();
  if (actor) {
    redirect(getDefaultRouteForPermissions(actor.permissions));
  }

  const resolvedParams = await searchParams;
  const nextPath =
    typeof resolvedParams.next === "string" ? resolvedParams.next : undefined;

  return <LoginForm nextPath={nextPath} />;
}

function LoginSkeleton() {
  return <Skeleton className="h-[430px] w-full max-w-md rounded-xl" />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background px-4 py-12">
      <Suspense fallback={<LoginSkeleton />}>
        <LoginGate searchParams={searchParams} />
      </Suspense>
      <p className="mt-6 text-xs text-muted-foreground">
        Love.cee Artisanal Bakery · Authorized Staff Only
      </p>
    </main>
  );
}
