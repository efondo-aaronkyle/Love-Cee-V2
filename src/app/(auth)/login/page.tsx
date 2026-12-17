import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/components/login-form";
import { getDefaultRouteForPermissions } from "@/lib/navigation";
import { getCurrentActor } from "@/server/auth/session";
import { AnimatedContent } from "@/components/reactbits/animated-content";

export const metadata: Metadata = {
  title: "Sign In",
};

async function RedirectIfAuthenticated() {
  const actor = await getCurrentActor();
  if (actor) {
    redirect(getDefaultRouteForPermissions(actor.permissions));
  }
  return null;
}

export default function LoginPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 md:p-10">
      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>

      <div className="flex w-full max-w-sm flex-col gap-2">
        <AnimatedContent
          trigger="mount"
          distance={20}
          duration={0.48}
          ease="power3.out"
          className="self-center"
        >
          <Link
            href="/login"
            className="flex items-center gap-2.5 font-medium text-foreground"
          >
            <Image
              src="/images/lovecee-logo.png"
              alt="Love Cee logo"
              width={40}
              height={40}
              priority
              className="size-10 rounded-full object-contain shadow-xs"
            />
            <span className="font-heading text-xl font-semibold tracking-tight">
              Love Cee
            </span>
          </Link>
        </AnimatedContent>

        <LoginForm />
      </div>
    </main>
  );
}
