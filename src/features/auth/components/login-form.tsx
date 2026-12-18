"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { loginSchema, type LoginFormValues } from "@/features/auth/schemas";
import type { AuthUser } from "@/features/auth/types";
import { getDefaultRouteForPermissions } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { AnimatedContent } from "@/components/reactbits/animated-content";
import { Input } from "@/components/ui/input";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";

interface LoginFormProps extends React.ComponentProps<"div"> {
  nextPath?: string;
}

function getSafeNextPath(nextPath?: string): string | null {
  if (!nextPath) return null;
  if (!nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return null;
  }
  if (nextPath === "/login") {
    return null;
  }
  return nextPath;
}

export function LoginForm({ className, nextPath, ...props }: LoginFormProps) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(values),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok: true; data: { user: AuthUser } }
        | { ok: false; error: { message: string } }
        | null;

      if (!response.ok || !payload || !payload.ok) {
        const message =
          payload && !payload.ok
            ? payload.error.message
            : "Unable to sign in. Please check your credentials.";
        setServerError(message);
        return;
      }

      toast.success(`Welcome back, ${payload.data.user.fullName}`);

      const searchNext =
        typeof window !== "undefined"
          ? (new URLSearchParams(window.location.search).get("next") ??
            undefined)
          : undefined;
      const destination =
        getSafeNextPath(nextPath ?? searchNext) ??
        getDefaultRouteForPermissions(payload.data.user.permissions);

      router.replace(destination);
      router.refresh();
    } catch {
      setServerError("Network error while signing in. Please try again.");
    }
  }

  return (
    <AnimatedContent
      trigger="mount"
      distance={28}
      duration={0.52}
      delay={0.06}
      stagger={0.08}
      ease="power3.out"
      className={cn("flex flex-col gap-3", className)}
      {...props}
    >
      <Card className="border-border bg-card shadow-sm">
        <CardHeader className="text-center">
          <CardTitle className="font-heading text-xl font-semibold">
            <h1>Welcome back</h1>
          </CardTitle>
          <CardDescription>Sign in with your account</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <FieldGroup>
              {serverError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
                >
                  {serverError}
                </div>
              ) : null}

              <Field data-invalid={Boolean(errors.identifier) || undefined}>
                <FieldLabel htmlFor="identifier">Username or Email</FieldLabel>
                <Input
                  id="identifier"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  placeholder="Enter your username or email"
                  className="h-11 bg-popover"
                  aria-invalid={Boolean(errors.identifier)}
                  {...register("identifier")}
                />
                {errors.identifier ? (
                  <FieldError>{errors.identifier.message}</FieldError>
                ) : null}
              </Field>

              <Field data-invalid={Boolean(errors.password) || undefined}>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="h-11 bg-popover pr-11"
                    aria-invalid={Boolean(errors.password)}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.password ? (
                  <FieldError>{errors.password.message}</FieldError>
                ) : null}
              </Field>

              <Field>
                <InteractiveHoverButton
                  type="submit"
                  disabled={isSubmitting}
                  icon={
                    isSubmitting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <LockKeyhole className="size-4" />
                    )
                  }
                  className="h-11 w-full"
                >
                  {isSubmitting ? "Signing in…" : "Sign In"}
                </InteractiveHoverButton>
                <FieldDescription className="text-center">
                  Need access? Contact an administrator.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>

      <FieldDescription className="px-6 text-center text-xs">
        Love Cee Cookie Shop · Authorized Staff Only
      </FieldDescription>
    </AnimatedContent>
  );
}
