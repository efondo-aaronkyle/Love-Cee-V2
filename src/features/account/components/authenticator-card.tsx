"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { IconStack } from "@/components/reui/icon-stack";
import {
  useBeginTotpSetup,
  useDisableTotp,
  useEnableTotp,
  useRegenerateRecoveryCodes,
} from "@/features/account/hooks/use-account-security";
import type { TotpSetupPayload } from "@/features/account/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";
import { Label } from "@/components/ui/label";

interface AuthenticatorCardProps {
  totpEnabled: boolean;
  remainingRecoveryCodes: number;
}

function downloadRecoveryCodesFile(codes: readonly string[]) {
  const content = [
    "Love Cee — Authenticator Backup Codes",
    "Keep these codes in a safe place. Each code can only be used once.",
    "",
    ...codes.map((code, index) => `${index + 1}. ${code}`),
    "",
  ].join("\n");

  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "love-cee-backup-codes.txt";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AuthenticatorCard({
  totpEnabled,
  remainingRecoveryCodes,
}: AuthenticatorCardProps) {
  const beginSetup = useBeginTotpSetup();
  const enableTotp = useEnableTotp();
  const disableTotp = useDisableTotp();
  const regenerateCodes = useRegenerateRecoveryCodes();

  const [setupOpen, setSetupOpen] = useState(false);
  const [setupData, setSetupData] = useState<TotpSetupPayload | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [setupError, setSetupError] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [recoveryDialogOpen, setRecoveryDialogOpen] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  const [passwordAction, setPasswordAction] = useState<
    "disable" | "regenerate" | null
  >(null);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordActionError, setPasswordActionError] = useState<string | null>(
    null,
  );

  async function handleStartSetup() {
    setSetupError(null);
    setVerifyCode("");
    try {
      const payload = await beginSetup.mutateAsync();
      setSetupData(payload);
      setSetupOpen(true);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not start authenticator setup",
      );
    }
  }

  async function handleConfirmEnable(event: React.FormEvent) {
    event.preventDefault();
    setSetupError(null);
    const cleaned = verifyCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleaned)) {
      setSetupError("Enter the 6-digit code shown on your phone.");
      return;
    }

    try {
      const result = await enableTotp.mutateAsync(cleaned);
      setSetupOpen(false);
      setSetupData(null);
      setVerifyCode("");
      setRecoveryCodes(result.recoveryCodes);
      setRecoveryDialogOpen(true);
      toast.success("Authenticator app turned on");
    } catch (error) {
      setSetupError(
        error instanceof Error
          ? error.message
          : "That code didn't match. Try the newest 6-digit code.",
      );
    }
  }

  async function handleCopySecret() {
    if (!setupData) return;
    try {
      await navigator.clipboard.writeText(
        setupData.manualSecret.replace(/\s+/g, ""),
      );
      setCopiedSecret(true);
      toast.success("Setup key copied");
      setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      toast.error("Could not copy setup key");
    }
  }

  async function handleCopyCodes() {
    if (!recoveryCodes) return;
    try {
      await navigator.clipboard.writeText(recoveryCodes.join("\n"));
      setCopiedCodes(true);
      toast.success("Backup codes copied");
      setTimeout(() => setCopiedCodes(false), 2000);
    } catch {
      toast.error("Could not copy backup codes");
    }
  }

  async function handlePasswordConfirmedAction(event: React.FormEvent) {
    event.preventDefault();
    setPasswordActionError(null);

    if (!confirmPassword.trim()) {
      setPasswordActionError("Enter your current password to continue.");
      return;
    }

    try {
      if (passwordAction === "disable") {
        await disableTotp.mutateAsync(confirmPassword);
        setPasswordAction(null);
        setConfirmPassword("");
        toast.success("Authenticator app turned off");
      } else if (passwordAction === "regenerate") {
        const result = await regenerateCodes.mutateAsync(confirmPassword);
        setPasswordAction(null);
        setConfirmPassword("");
        setRecoveryCodes(result.recoveryCodes);
        setRecoveryDialogOpen(true);
        toast.success("New backup codes ready");
      }
    } catch (error) {
      setPasswordActionError(
        error instanceof Error ? error.message : "Current password is incorrect",
      );
    }
  }

  return (
    <>
      <div
        aria-labelledby="authenticator-heading"
        className="space-y-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <Smartphone className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="authenticator-heading"
                  className="font-heading text-sm font-semibold text-foreground"
                >
                  Authenticator App
                </h3>
                {totpEnabled ? (
                  <Badge className="bg-status-healthy/15 text-[11px] font-medium text-status-healthy hover:bg-status-healthy/15">
                    On
                  </Badge>
                ) : (
                  <Badge
                    variant="secondary"
                    className="text-[11px] font-medium text-muted-foreground"
                  >
                    Off
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Use <strong>Google</strong> or{" "}
                <strong>Microsoft Authenticator</strong> for a 6-digit login
                code.
              </p>
            </div>
          </div>

          {!totpEnabled ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleStartSetup}
              disabled={beginSetup.isPending}
              className="h-9 shrink-0 gap-1.5 bg-popover px-3.5 text-sm font-medium hover:bg-secondary"
            >
              {beginSetup.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              )}
              Set Up
            </Button>
          ) : null}
        </div>

        {totpEnabled ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/80 bg-background/60 px-3.5 py-2.5">
            <p className="text-xs font-medium text-muted-foreground">
              {remainingRecoveryCodes}{" "}
              {remainingRecoveryCodes === 1 ? "backup code" : "backup codes"}{" "}
              left
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setConfirmPassword("");
                  setPasswordActionError(null);
                  setPasswordAction("regenerate");
                }}
                className="h-8 gap-1.5 bg-card text-xs"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                New Backup Codes
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setConfirmPassword("");
                  setPasswordActionError(null);
                  setPasswordAction("disable");
                }}
                className="h-8 gap-1.5 border-destructive/30 bg-card text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <ShieldOff className="size-3.5" aria-hidden="true" />
                Turn Off
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-background/40 py-5 text-center">
            <IconStack aria-hidden="true" className="h-14 w-12">
              <Smartphone className="size-3.5" />
            </IconStack>
            <p className="text-xs text-muted-foreground">
              No authenticator app connected yet. Click Set Up to add your
              phone.
            </p>
          </div>
        )}
      </div>

      {/* Setup Authenticator QR & Verify Dialog */}
      <Dialog
        open={setupOpen}
        onOpenChange={(open) => {
          setSetupOpen(open);
          if (!open) {
            setSetupError(null);
            setVerifyCode("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">
              Connect Authenticator App
            </DialogTitle>
            <DialogDescription>
              Follow these 2 quick steps using Google Authenticator or Microsoft
              Authenticator.
            </DialogDescription>
          </DialogHeader>

          {setupData ? (
            <form onSubmit={handleConfirmEnable} className="min-w-0 space-y-4">
              <DialogBody className="min-w-0 space-y-4">
                {/* Step 1: Scan QR */}
                <div className="min-w-0 space-y-2.5">
                  <p className="text-sm font-medium text-foreground">
                    1. Scan this QR code in your authenticator app
                  </p>
                  <div className="flex min-w-0 flex-col items-center gap-3 rounded-xl border border-border bg-background/70 p-4">
                    <div className="rounded-lg border border-border bg-white p-2 shadow-2xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={setupData.qrCodeDataUrl}
                        alt="Authenticator setup QR code"
                        width={176}
                        height={176}
                        className="size-44"
                      />
                    </div>
                    <div className="w-full min-w-0 space-y-1.5">
                      <p className="text-center text-xs text-muted-foreground">
                        Can&apos;t scan? Copy this setup key instead:
                      </p>
                      <div className="flex w-full min-w-0 items-center gap-1.5">
                        <code className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap rounded-md border border-border bg-card px-2.5 py-1.5 text-center font-mono text-[11px] font-semibold tracking-normal text-foreground">
                          {setupData.manualSecret}
                        </code>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          onClick={handleCopySecret}
                          aria-label={
                            copiedSecret ? "Setup key copied" : "Copy setup key"
                          }
                          title={copiedSecret ? "Copied" : "Copy setup key"}
                          className="size-8 shrink-0 bg-card"
                        >
                          {copiedSecret ? (
                            <Check className="size-3.5 text-status-healthy" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Enter 6-digit code */}
                <div className="space-y-1.5">
                  <Label htmlFor="totp-verify-code" className="text-sm font-medium">
                    2. Enter the 6-digit code shown in your app
                  </Label>
                  <Input
                    id="totp-verify-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={7}
                    placeholder="000000"
                    value={verifyCode}
                    onChange={(event) => {
                      setVerifyCode(event.target.value.replace(/[^\d\s]/g, ""));
                      setSetupError(null);
                    }}
                    className="h-11 bg-background text-center font-mono text-lg tracking-[0.35em] tabular-nums"
                  />
                  {setupError ? (
                    <p role="alert" className="text-xs text-destructive">
                      {setupError}
                    </p>
                  ) : null}
                </div>
              </DialogBody>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={enableTotp.isPending}
                  onClick={() => setSetupOpen(false)}
                  className="h-11 w-full px-5 sm:flex-1"
                >
                  Cancel
                </Button>
                <InteractiveHoverButton
                  type="submit"
                  disabled={enableTotp.isPending}
                  icon={
                    enableTotp.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="size-4" />
                    )
                  }
                  className="h-11 w-full px-5 sm:flex-1"
                >
                  {enableTotp.isPending ? "Checking…" : "Verify & Turn On"}
                </InteractiveHoverButton>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* One-Time Backup Recovery Codes Dialog */}
      <Dialog
        open={recoveryDialogOpen}
        onOpenChange={(open) => {
          setRecoveryDialogOpen(open);
          if (!open) {
            setRecoveryCodes(null);
            setCopiedCodes(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">
              Save Your Backup Codes
            </DialogTitle>
            <DialogDescription>
              Keep these 8 one-time codes somewhere safe in case you lose your
              phone. You won&apos;t see them again.
            </DialogDescription>
          </DialogHeader>

          {recoveryCodes ? (
            <>
              <DialogBody className="space-y-3.5">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-border bg-background/70 px-4 py-3.5">
                  {recoveryCodes.map((code) => (
                    <div
                      key={code}
                      className="py-1 text-center font-mono text-sm font-semibold tracking-wider text-foreground tabular-nums select-all"
                    >
                      {code}
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCopyCodes}
                    className="h-10 flex-1 gap-2 bg-background"
                  >
                    {copiedCodes ? (
                      <Check className="size-4 text-status-healthy" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                    {copiedCodes ? "Copied" : "Copy All"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => downloadRecoveryCodesFile(recoveryCodes)}
                    className="h-10 flex-1 gap-2 bg-background"
                  >
                    <Download className="size-4" aria-hidden="true" />
                    Save File
                  </Button>
                </div>
              </DialogBody>

              <DialogFooter>
                <InteractiveHoverButton
                  type="button"
                  onClick={() => setRecoveryDialogOpen(false)}
                  icon={<Check className="size-4" />}
                  className="h-11 w-full px-5"
                >
                  Done, I Saved Them
                </InteractiveHoverButton>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Password Confirm Dialog for Disable / Regenerate */}
      <Dialog
        open={passwordAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPasswordAction(null);
            setConfirmPassword("");
            setPasswordActionError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">
              {passwordAction === "disable"
                ? "Turn Off Authenticator App?"
                : "Create New Backup Codes?"}
            </DialogTitle>
            <DialogDescription>
              {passwordAction === "disable"
                ? "Enter your password to turn off 6-digit phone codes."
                : "Your old backup codes will stop working. Enter your password to make 8 new ones."}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handlePasswordConfirmedAction}
            className="min-w-0 space-y-4"
          >
            <DialogBody>
              <div className="space-y-1.5">
                <Label htmlFor="mfa-confirm-password">Current Password</Label>
                <Input
                  id="mfa-confirm-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your current password"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    setPasswordActionError(null);
                  }}
                  className="h-11 bg-background"
                />
                {passwordActionError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {passwordActionError}
                  </p>
                ) : null}
              </div>
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={disableTotp.isPending || regenerateCodes.isPending}
                onClick={() => setPasswordAction(null)}
                className="h-11 w-full px-5 sm:flex-1"
              >
                Cancel
              </Button>
              <InteractiveHoverButton
                type="submit"
                disabled={disableTotp.isPending || regenerateCodes.isPending}
                icon={
                  disableTotp.isPending || regenerateCodes.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : passwordAction === "disable" ? (
                    <ShieldOff className="size-4" />
                  ) : (
                    <RefreshCw className="size-4" />
                  )
                }
                className="h-11 w-full px-5 sm:flex-1"
              >
                {disableTotp.isPending || regenerateCodes.isPending
                  ? "Working…"
                  : passwordAction === "disable"
                    ? "Turn Off"
                    : "Create New Codes"}
              </InteractiveHoverButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
