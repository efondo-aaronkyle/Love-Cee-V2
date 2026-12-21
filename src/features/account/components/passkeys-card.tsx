"use client";

import { useState, useSyncExternalStore } from "react";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import {
  Check,
  Fingerprint,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { IconStack } from "@/components/reui/icon-stack";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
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
import {
  useDeletePasskey,
  useRegisterPasskey,
  useRenamePasskey,
} from "@/features/account/hooks/use-account-security";
import type { PasskeyItem } from "@/features/account/types";
import { formatShopDateTime } from "@/lib/format";

interface PasskeysCardProps {
  passkeys: readonly PasskeyItem[];
}

const EMPTY_SUBSCRIBE = () => () => {};

function useWebAuthnSupported(): boolean {
  return useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => browserSupportsWebAuthn(),
    () => true,
  );
}

function getDefaultPasskeyLabel(): string {
  if (typeof navigator === "undefined") return "This Device";
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Macintosh/i.test(ua)) return "Mac Touch ID";
  if (/Windows/i.test(ua)) return "Windows Laptop";
  if (/Android/i.test(ua)) return "Android Phone";
  return "This Device";
}

export function PasskeysCard({ passkeys }: PasskeysCardProps) {
  const isSupported = useWebAuthnSupported();
  const registerPasskey = useRegisterPasskey();
  const renamePasskey = useRenamePasskey();
  const deletePasskey = useDeletePasskey();

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [addError, setAddError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [deletingPasskey, setDeletingPasskey] = useState<PasskeyItem | null>(
    null,
  );

  function openAddDialog() {
    setNewName(getDefaultPasskeyLabel());
    setAddError(null);
    setAddOpen(true);
  }

  async function handleAddPasskey(event: React.FormEvent) {
    event.preventDefault();
    setAddError(null);
    const trimmed = newName.trim();
    if (!trimmed) {
      setAddError("Give this device a name so you can recognize it later.");
      return;
    }

    try {
      await registerPasskey.mutateAsync(trimmed);
      setAddOpen(false);
      setNewName("");
      toast.success(`Passkey "${trimmed}" added`);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not add passkey";
      if (
        message.includes("NotAllowedError") ||
        message.toLowerCase().includes("cancelled") ||
        message.toLowerCase().includes("timed out")
      ) {
        setAddError("The device prompt was cancelled. Click Continue to retry.");
      } else {
        setAddError(message);
      }
    }
  }

  async function handleSaveRename(id: string) {
    const trimmed = editingName.trim();
    if (!trimmed) {
      toast.error("Device name cannot be empty");
      return;
    }
    try {
      await renamePasskey.mutateAsync({ id, name: trimmed });
      setEditingId(null);
      toast.success("Passkey renamed");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not rename passkey",
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deletingPasskey) return;
    try {
      await deletePasskey.mutateAsync(deletingPasskey.id);
      toast.success(`Removed "${deletingPasskey.name}"`);
      setDeletingPasskey(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not remove passkey",
      );
    }
  }

  return (
    <>
      <div aria-labelledby="passkeys-heading" className="space-y-4">
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <Fingerprint className="size-4" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="passkeys-heading"
                  className="font-heading text-sm font-semibold text-foreground"
                >
                  Passkey Sign-In
                </h3>
                {passkeys.length > 0 ? (
                  <Badge className="bg-status-healthy/15 text-[11px] font-medium text-status-healthy hover:bg-status-healthy/15">
                    {passkeys.length}{" "}
                    {passkeys.length === 1 ? "Device" : "Devices"}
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
                Sign in with Face ID, fingerprint, or device PIN — no codes
                needed.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={openAddDialog}
            disabled={!isSupported}
            className="h-9 shrink-0 gap-1.5 bg-popover px-3.5 text-sm font-medium hover:bg-secondary"
          >
            <Plus className="size-4 text-primary" aria-hidden="true" />
            Add Device
          </Button>
        </div>

        {!isSupported ? (
          <p className="rounded-lg border border-border bg-background/60 px-3.5 py-2.5 text-xs text-muted-foreground">
            This browser doesn&apos;t support Passkeys. Try Chrome, Edge,
            Safari, or Firefox.
          </p>
        ) : passkeys.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-background/40 py-5 text-center">
            <IconStack aria-hidden="true" className="h-14 w-12">
              <Fingerprint className="size-3.5" />
            </IconStack>
            <p className="text-xs text-muted-foreground">
              No devices saved yet. Add this device for one-tap sign-in.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {passkeys.map((passkey) => {
              const isEditing = editingId === passkey.id;
              return (
                <li
                  key={passkey.id}
                  className="flex flex-col gap-2.5 rounded-lg border border-border/80 bg-background/60 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <Input
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveRename(passkey.id);
                            }
                            if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          aria-label="Rename passkey"
                          className="h-8 max-w-xs bg-card text-sm"
                          autoFocus
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          onClick={() => handleSaveRename(passkey.id)}
                          disabled={renamePasskey.isPending}
                          aria-label="Save passkey name"
                          className="size-8"
                        >
                          <Check className="size-3.5 text-status-healthy" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel rename"
                          className="size-8"
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <p className="truncate text-sm font-medium text-foreground">
                        {passkey.name}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Added {formatShopDateTime(passkey.createdAt)}
                      {passkey.lastUsedAt
                        ? ` · Last used ${formatShopDateTime(passkey.lastUsedAt)}`
                        : ""}
                    </p>
                  </div>

                  {!isEditing ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setEditingId(passkey.id);
                          setEditingName(passkey.name);
                        }}
                        aria-label={`Rename ${passkey.name}`}
                        className="size-8 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => setDeletingPasskey(passkey)}
                        aria-label={`Remove ${passkey.name}`}
                        className="size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Add Passkey Dialog */}
      <Dialog
        open={addOpen}
        onOpenChange={(open) => {
          setAddOpen(open);
          if (!open) setAddError(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">
              Add a Passkey Device
            </DialogTitle>
            <DialogDescription>
              Name this device, then confirm with Face ID, fingerprint, or your
              device PIN when prompted.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddPasskey} className="min-w-0 space-y-4">
            <DialogBody>
              <div className="space-y-1.5">
                <Label htmlFor="passkey-name">Device Name</Label>
                <Input
                  id="passkey-name"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    setAddError(null);
                  }}
                  placeholder="e.g. Shop Laptop or Francee's Phone"
                  className="h-11 bg-background"
                  autoFocus
                />
                {addError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {addError}
                  </p>
                ) : null}
              </div>
            </DialogBody>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={registerPasskey.isPending}
                onClick={() => setAddOpen(false)}
                className="h-11 w-full px-5 sm:flex-1"
              >
                Cancel
              </Button>
              <InteractiveHoverButton
                type="submit"
                disabled={registerPasskey.isPending}
                icon={
                  registerPasskey.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Fingerprint className="size-4" />
                  )
                }
                className="h-11 w-full px-5 sm:flex-1"
              >
                {registerPasskey.isPending ? "Waiting…" : "Continue"}
              </InteractiveHoverButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deletingPasskey !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingPasskey(null);
        }}
        title="Remove this device?"
        description={
          deletingPasskey
            ? `"${deletingPasskey.name}" will no longer be able to sign in with a passkey.`
            : ""
        }
        confirmLabel="Remove Device"
        icon={Trash2}
        isPending={deletePasskey.isPending}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
