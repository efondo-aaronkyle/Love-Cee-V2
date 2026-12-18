"use client";

import { useState } from "react";
import { Loader2, ShieldPlus } from "lucide-react";
import { toast } from "sonner";
import { useCreateRole } from "@/features/roles/hooks/use-roles";
import type { PermissionCatalogItem } from "@/features/roles/types";
import { ApiClientError } from "@/lib/api-client";
import type { PermissionKey } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

interface CreateRoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  permissions: readonly PermissionCatalogItem[];
  onCreated: (roleId: number) => void;
}

function CreateRoleForm({
  permissions,
  onClose,
  onCreated,
}: {
  permissions: readonly PermissionCatalogItem[];
  onClose: () => void;
  onCreated: (roleId: number) => void;
}) {
  const createMutation = useCreateRole();
  const [displayName, setDisplayName] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<Set<PermissionKey>>(() => new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function togglePermission(key: PermissionKey, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    try {
      const result = await createMutation.mutateAsync({
        name: name.trim().toLowerCase(),
        displayName: displayName.trim(),
        description: description.trim() || null,
        permissionKeys: Array.from(selected),
      });
      toast.success(`Created role "${result.role.displayName}"`);
      onCreated(result.role.id);
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : "Unable to create role.",
      );
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <DialogBody className="space-y-4 py-0.5">
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="role-display-name">Display Name</Label>
          <Input
            id="role-display-name"
            value={displayName}
            onChange={(e) => {
              const val = e.target.value;
              setDisplayName(val);
              if (!name) {
                setName(
                  val
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "_")
                    .replace(/^_|_$/g, ""),
                );
              }
            }}
            placeholder="e.g. Shift Lead"
            className="h-10 bg-background"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="role-key">Role Key</Label>
          <Input
            id="role-key"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="shift_lead"
            className="h-10 bg-background font-mono"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="role-description">Description (Optional)</Label>
        <Textarea
          id="role-description"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short summary of this role's counter responsibilities"
          className="bg-background"
        />
      </div>

      <div className="space-y-2">
        <Label>Initial Permissions ({selected.size})</Label>
        <div className="max-h-52 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-background p-3">
          {permissions.map((perm) => (
            <div
              key={perm.key}
              className="flex items-center justify-between gap-3 py-1"
            >
              <div className="min-w-0">
                <p className="font-mono text-xs font-medium text-foreground">
                  {perm.key}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {perm.description}
                </p>
              </div>
              <Switch
                checked={selected.has(perm.key)}
                onCheckedChange={(checked) =>
                  togglePermission(perm.key, checked)
                }
                aria-label={`Grant ${perm.key}`}
              />
            </div>
          ))}
        </div>
      </div>
      </DialogBody>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={createMutation.isPending}
          onClick={onClose}
          className="h-11 w-full px-5 sm:flex-1"
        >
          Cancel
        </Button>
        <InteractiveHoverButton
          type="submit"
          disabled={createMutation.isPending}
          icon={
            createMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ShieldPlus className="size-4" />
            )
          }
          className="h-11 w-full px-5 sm:flex-1"
        >
          {createMutation.isPending ? "Creating…" : "Create Role"}
        </InteractiveHoverButton>
      </DialogFooter>
    </form>
  );
}

export function CreateRoleDialog({
  open,
  onOpenChange,
  permissions,
  onCreated,
}: CreateRoleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Create Custom Role
          </DialogTitle>
          <DialogDescription>
            Define a new staff role and select its granular permissions.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <CreateRoleForm
            permissions={permissions}
            onClose={() => onOpenChange(false)}
            onCreated={onCreated}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
