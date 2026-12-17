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
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface LoginFormProps {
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

export function LoginForm({ nextPath }: LoginFormProps) {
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

      const destination =
        getSafeNextPath(nextPath) ??
        getDefaultRouteForPermissions(payload.data.user.permissions);

      router.replace(destination);
      router.refresh();
    } catch {
      setServerError("Network error while signing in. Please try again.");
    }
  }

  return (
    <Card className="w-full max-w-md border-border bg-card shadow-sm">
      <CardHeader className="space-y-3 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary font-heading text-lg font-bold text-primary-foreground">
            Lc
          </div>
          <div>
            <p className="font-heading text-xl font-semibold tracking-tight text-foreground">
              Love.cee
            </p>
            <p className="text-xs text-muted-foreground">
              Bakery POS &amp; Inventory System
            </p>
          </div>
        </div>
        <div className="space-y-1 pt-1">
          <CardTitle className="font-heading text-2xl font-semibold">
            <h1>Staff Sign In</h1>
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Enter your staff username or email to open the counter workspace.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
            >
              {serverError}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="identifier" className="text-sm font-medium">
              Username or Email
            </Label>
            <Input
              id="identifier"
              type="text"
              autoComplete="username"
              autoFocus
              placeholder="e.g. superadmin"
              className="h-11 bg-popover"
              aria-invalid={Boolean(errors.identifier)}
              {...register("identifier")}
            />
            {errors.identifier ? (
              <p className="text-xs text-destructive">
                {errors.identifier.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-sm font-medium">
              Password
            </Label>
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
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 h-11 w-full bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Signing in…
              </>
            ) : (
              <>
                <LockKeyhole className="size-4" aria-hidden="true" />
                Sign In to Counter
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
