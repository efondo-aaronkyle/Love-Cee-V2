"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, KeyRound, Loader2, Save } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useChangePassword } from "@/features/account/hooks/use-account-security";
import {
  changePasswordSchema,
  type ChangePasswordInput,
} from "@/features/account/schemas";
import { ApiClientError } from "@/lib/api-client";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";
import { Switch } from "@/components/ui/switch";

export function ChangePasswordCard() {
  const changePassword = useChangePassword();
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
      revokeOtherSessions: true,
    },
  });

  async function onSubmit(values: ChangePasswordInput) {
    try {
      const result = await changePassword.mutateAsync(values);
      reset({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
        revokeOtherSessions: true,
      });
      toast.success(
        result.revokedOtherSessions
          ? "Password updated and other devices signed out"
          : "Password updated",
      );
    } catch (error) {
      if (error instanceof ApiClientError && error.fieldErrors) {
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          if (
            field === "currentPassword" ||
            field === "newPassword" ||
            field === "confirmPassword"
          ) {
            setError(field, { message: messages[0] });
          }
        }
      }
      toast.error(
        error instanceof Error ? error.message : "Could not update password",
      );
    }
  }

  return (
    <section
      aria-labelledby="change-password-heading"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="mb-5 flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
          <KeyRound className="size-4" aria-hidden="true" />
        </div>
        <div>
          <h2
            id="change-password-heading"
            className="font-heading text-base font-semibold text-foreground"
          >
            Change Password
          </h2>
          <p className="text-sm text-muted-foreground">
            Pick a new password with at least 8 characters.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <Field data-invalid={Boolean(errors.currentPassword) || undefined}>
            <FieldLabel htmlFor="current-password">Current Password</FieldLabel>
            <div className="relative">
              <Input
                id="current-password"
                type={showCurrent ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your current password"
                className="h-11 bg-popover pr-11"
                aria-invalid={Boolean(errors.currentPassword)}
                {...register("currentPassword")}
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={
                  showCurrent ? "Hide current password" : "Show current password"
                }
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
              >
                {showCurrent ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.currentPassword ? (
              <FieldError>{errors.currentPassword.message}</FieldError>
            ) : null}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={Boolean(errors.newPassword) || undefined}>
              <FieldLabel htmlFor="new-password">New Password</FieldLabel>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showNew ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="h-11 bg-popover pr-11"
                  aria-invalid={Boolean(errors.newPassword)}
                  {...register("newPassword")}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={
                    showNew ? "Hide new password" : "Show new password"
                  }
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  {showNew ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.newPassword ? (
                <FieldError>{errors.newPassword.message}</FieldError>
              ) : null}
            </Field>

            <Field data-invalid={Boolean(errors.confirmPassword) || undefined}>
              <FieldLabel htmlFor="confirm-password">
                Confirm New Password
              </FieldLabel>
              <div className="relative">
                <Input
                  id="confirm-password"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Type it again"
                  className="h-11 bg-popover pr-11"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  {...register("confirmPassword")}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={
                    showConfirm
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  {showConfirm ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.confirmPassword ? (
                <FieldError>{errors.confirmPassword.message}</FieldError>
              ) : null}
            </Field>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-border/80 bg-background/60 px-3.5 py-3">
            <div className="space-y-0.5">
              <label
                htmlFor="revoke-other-sessions"
                className="text-sm font-medium text-foreground"
              >
                Log out other devices
              </label>
              <FieldDescription className="text-xs">
                Also sign out on other phones or laptops after saving.
              </FieldDescription>
            </div>
            <Controller
              control={control}
              name="revokeOtherSessions"
              render={({ field }) => (
                <Switch
                  id="revoke-other-sessions"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>

          <div className="pt-1">
            <InteractiveHoverButton
              type="submit"
              disabled={changePassword.isPending}
              icon={
                changePassword.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )
              }
              className="h-11 w-full px-5 sm:w-auto"
            >
              {changePassword.isPending ? "Saving…" : "Save New Password"}
            </InteractiveHoverButton>
          </div>
        </FieldGroup>
      </form>
    </section>
  );
}
