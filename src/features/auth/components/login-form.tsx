"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  browserSupportsWebAuthn,
  startAuthentication,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { MfaChallengeInfo } from "@/features/account/types";
import { loginSchema, type LoginFormValues } from "@/features/auth/schemas";
import type { AuthUser } from "@/features/auth/types";
import { getDefaultRouteForPermissions } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { AnimatedContent } from "@/components/reactbits/animated-content";
import { Button } from "@/components/ui/button";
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
import { Input } from "@/components/ui/input";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";

interface LoginFormProps extends React.ComponentProps<"div"> {
  nextPath?: string;
}

const EMPTY_SUBSCRIBE = () => () => {};

function useWebAuthnSupported(): boolean {
  return useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => browserSupportsWebAuthn(),
    () => true,
  );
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
  const supportsPasskeys = useWebAuthnSupported();

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [mfaChallenge, setMfaChallenge] = useState<MfaChallengeInfo | null>(
    null,
  );
  const [mfaCode, setMfaCode] = useState("");
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [isVerifyingMfa, setIsVerifyingMfa] = useState(false);
  const [isPasskeyPending, setIsPasskeyPending] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  function completeSignIn(user: AuthUser) {
    toast.success(`Welcome back, ${user.fullName}`);

    // Clear credentials & MFA challenge state so Next.js client cache never
    // restores an old verification screen or typed password after sign-out.
    reset({ identifier: "", password: "" });
    setMfaChallenge(null);
    setMfaCode("");
    setUseRecoveryCode(false);
    setShowPassword(false);
    setServerError(null);

    const searchNext =
      typeof window !== "undefined"
        ? (new URLSearchParams(window.location.search).get("next") ?? undefined)
        : undefined;
    const destination =
      getSafeNextPath(nextPath ?? searchNext) ??
      getDefaultRouteForPermissions(user.permissions);

    router.replace(destination);
    router.refresh();
  }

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
        | { ok: true; data: { mfaRequired: false; user: AuthUser } }
        | { ok: true; data: MfaChallengeInfo }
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

      if (payload.data.mfaRequired) {
        setMfaChallenge(payload.data);
        setMfaCode("");
        setUseRecoveryCode(false);
        setServerError(null);
        return;
      }

      completeSignIn(payload.data.user);
    } catch {
      setServerError("Network error while signing in. Please try again.");
    }
  }

  async function handleVerifyTotp(event: React.FormEvent) {
    event.preventDefault();
    setServerError(null);

    const trimmed = mfaCode.trim();
    if (!trimmed) {
      setServerError(
        useRecoveryCode
          ? "Enter one of your 8-character backup codes."
          : "Enter the 6-digit code from your authenticator app.",
      );
      return;
    }

    setIsVerifyingMfa(true);
    try {
      const response = await fetch("/api/auth/mfa/verify-totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          code: trimmed,
          isRecoveryCode: useRecoveryCode,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok: true; data: { user: AuthUser } }
        | { ok: false; error: { message: string } }
        | null;

      if (!response.ok || !payload || !payload.ok) {
        setServerError(
          payload && !payload.ok
            ? payload.error.message
            : "Verification failed. Please check the code and try again.",
        );
        return;
      }

      completeSignIn(payload.data.user);
    } catch {
      setServerError("Network error while verifying code. Please try again.");
    } finally {
      setIsVerifyingMfa(false);
    }
  }

  async function handlePasskeySignIn() {
    setServerError(null);
    setIsPasskeyPending(true);

    try {
      const optionsRes = await fetch("/api/auth/passkeys/login/options", {
        method: "POST",
        credentials: "include",
      });
      const optionsPayload = (await optionsRes.json().catch(() => null)) as
        | { ok: true; data: { options: PublicKeyCredentialRequestOptionsJSON } }
        | { ok: false; error: { message: string } }
        | null;

      if (!optionsRes.ok || !optionsPayload || !optionsPayload.ok) {
        setServerError(
          optionsPayload && !optionsPayload.ok
            ? optionsPayload.error.message
            : "Could not start passkey sign-in.",
        );
        return;
      }

      const assertion = await startAuthentication({
        optionsJSON: optionsPayload.data.options,
      });

      const verifyRes = await fetch("/api/auth/passkeys/login/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ response: assertion }),
      });

      const verifyPayload = (await verifyRes.json().catch(() => null)) as
        | { ok: true; data: { user: AuthUser } }
        | { ok: false; error: { message: string } }
        | null;

      if (!verifyRes.ok || !verifyPayload || !verifyPayload.ok) {
        setServerError(
          verifyPayload && !verifyPayload.ok
            ? verifyPayload.error.message
            : "Passkey sign-in failed. Please try again or use your password.",
        );
        return;
      }

      completeSignIn(verifyPayload.data.user);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Passkey sign-in failed";
      if (
        message.includes("NotAllowedError") ||
        message.toLowerCase().includes("cancelled") ||
        message.toLowerCase().includes("timed out")
      ) {
        setServerError("Passkey prompt was cancelled. Try again when ready.");
      } else {
        setServerError(message);
      }
    } finally {
      setIsPasskeyPending(false);
    }
  }

  async function handleBackToPassword() {
    setMfaChallenge(null);
    setMfaCode("");
    setUseRecoveryCode(false);
    setServerError(null);
    await fetch("/api/auth/mfa/cancel", {
      method: "POST",
      credentials: "include",
    }).catch(() => undefined);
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
        {mfaChallenge ? (
          <>
            <CardHeader className="text-center">
              <div className="mx-auto mb-1 flex size-10 items-center justify-center rounded-full bg-secondary text-primary">
                <ShieldCheck className="size-5" aria-hidden="true" />
              </div>
              <CardTitle className="font-heading text-xl font-semibold">
                <h1>
                  {mfaChallenge.methods.totp
                    ? useRecoveryCode
                      ? "Enter Backup Code"
                      : "Enter Your Code"
                    : "Confirm It's You"}
                </h1>
              </CardTitle>
              <CardDescription>
                {mfaChallenge.methods.totp
                  ? useRecoveryCode
                    ? "Enter one of your saved 8-character backup codes for "
                    : "Open Google or Microsoft Authenticator for "
                  : "Confirm with Face ID, fingerprint, or PIN for "}
                <span className="font-mono font-medium text-foreground">
                  @{mfaChallenge.userHint.username}
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {serverError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
                >
                  {serverError}
                </div>
              ) : null}

              {mfaChallenge.methods.totp ? (
                <form onSubmit={handleVerifyTotp} noValidate>
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor="mfa-code">
                        {useRecoveryCode ? "Backup Code" : "6-Digit Code"}
                      </FieldLabel>
                      <Input
                        id="mfa-code"
                        type="text"
                        inputMode={useRecoveryCode ? "text" : "numeric"}
                        autoComplete="one-time-code"
                        autoFocus
                        maxLength={useRecoveryCode ? 12 : 7}
                        placeholder={useRecoveryCode ? "XXXX-XXXX" : "000000"}
                        value={mfaCode}
                        onChange={(event) => {
                          const raw = event.target.value;
                          setMfaCode(
                            useRecoveryCode
                              ? raw.toUpperCase()
                              : raw.replace(/[^\d\s]/g, ""),
                          );
                          setServerError(null);
                        }}
                        className="h-12 bg-popover text-center font-mono text-xl tracking-[0.3em] tabular-nums"
                      />
                    </Field>

                    <Field>
                      <InteractiveHoverButton
                        type="submit"
                        disabled={isVerifyingMfa || isPasskeyPending}
                        icon={
                          isVerifyingMfa ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <ShieldCheck className="size-4" />
                          )
                        }
                        className="h-11 w-full"
                      >
                        {isVerifyingMfa ? "Checking…" : "Verify & Sign In"}
                      </InteractiveHoverButton>

                      <button
                        type="button"
                        onClick={() => {
                          setUseRecoveryCode((prev) => !prev);
                          setMfaCode("");
                          setServerError(null);
                        }}
                        className="mt-1 w-full text-center text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      >
                        {useRecoveryCode
                          ? "Use 6-digit code instead"
                          : "Use a backup code instead"}
                      </button>
                    </Field>
                  </FieldGroup>
                </form>
              ) : null}

              {mfaChallenge.methods.passkey && supportsPasskeys ? (
                <div className="space-y-3">
                  {mfaChallenge.methods.totp ? (
                    <div className="relative flex items-center justify-center">
                      <span className="h-px flex-1 bg-border" />
                      <span className="px-3 text-xs text-muted-foreground">
                        or
                      </span>
                      <span className="h-px flex-1 bg-border" />
                    </div>
                  ) : null}

                  {mfaChallenge.methods.totp ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isPasskeyPending || isVerifyingMfa}
                      onClick={handlePasskeySignIn}
                      className="h-11 w-full gap-2 bg-popover text-sm font-medium hover:bg-secondary"
                    >
                      {isPasskeyPending ? (
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Fingerprint
                          className="size-4 text-primary"
                          aria-hidden="true"
                        />
                      )}
                      {isPasskeyPending
                        ? "Waiting for device…"
                        : "Use Passkey Instead"}
                    </Button>
                  ) : (
                    <InteractiveHoverButton
                      type="button"
                      disabled={isPasskeyPending || isVerifyingMfa}
                      onClick={handlePasskeySignIn}
                      icon={
                        isPasskeyPending ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Fingerprint className="size-4" />
                        )
                      }
                      className="h-11 w-full"
                    >
                      {isPasskeyPending
                        ? "Waiting for device…"
                        : "Verify with Passkey"}
                    </InteractiveHoverButton>
                  )}
                </div>
              ) : null}

              <div className="border-t border-border/70 pt-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleBackToPassword}
                  className="h-9 w-full gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  Back to Sign In
                </Button>
              </div>
            </CardContent>
          </>
        ) : (
          <>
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

                  <Field
                    data-invalid={Boolean(errors.identifier) || undefined}
                  >
                    <FieldLabel htmlFor="identifier">
                      Username or Email
                    </FieldLabel>
                    <Input
                      id="identifier"
                      type="text"
                      autoComplete="username webauthn"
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
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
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
                      disabled={isSubmitting || isPasskeyPending}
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

                    {supportsPasskeys ? (
                      <>
                        <div className="relative my-1 flex items-center justify-center">
                          <span className="h-px flex-1 bg-border" />
                          <span className="px-3 text-xs text-muted-foreground">
                            or
                          </span>
                          <span className="h-px flex-1 bg-border" />
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          disabled={isPasskeyPending || isSubmitting}
                          onClick={handlePasskeySignIn}
                          className="h-11 w-full gap-2 bg-popover text-sm font-medium hover:bg-secondary"
                        >
                          {isPasskeyPending ? (
                            <Loader2
                              className="size-4 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Fingerprint
                              className="size-4 text-primary"
                              aria-hidden="true"
                            />
                          )}
                          {isPasskeyPending
                            ? "Waiting for passkey…"
                            : "Sign in with a Passkey"}
                        </Button>
                      </>
                    ) : null}

                    <FieldDescription className="text-center">
                      Need access? Contact an administrator.
                    </FieldDescription>
                  </Field>
                </FieldGroup>
              </form>
            </CardContent>
          </>
        )}
      </Card>

      <FieldDescription className="px-6 text-center text-xs">
        Love Cee Cookie Shop · Authorized Staff Only
      </FieldDescription>
    </AnimatedContent>
  );
}
