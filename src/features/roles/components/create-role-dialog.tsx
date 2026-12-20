"use client";

import { useMemo, useState } from "react";
import { Loader2, ShieldPlus } from "lucide-react";
import { toast } from "sonner";
import { useCreateRole } from "@/features/roles/hooks/use-roles";
import type { PermissionCatalogItem } from "@/features/roles/types";
import { ApiClientError } from "@/lib/api-client";
import { PERMISSIONS, type PermissionKey } from "@/lib/permissions";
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
import { Textarea } from "@/components/ui/textarea";
import {
  PermissionsAccordion,
  groupPermissionsByModule,
} from "./permissions-accordion";

interface CreateRoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  permissions: readonly PermissionCatalogItem[];
  onCreated: (roleId: number) => void;
}

const ROLE_PRESETS: readonly {
  label: string;
  permissions: readonly PermissionKey[];
}[] = [
  {
    label: "POS Only",
    permissions: [
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.ORDERS_VIEW,
      PERMISSIONS.ORDERS_CREATE,
    ],
  },
  {
    label: "Inventory Only",
    permissions: [
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.PRODUCTS_CREATE,
      PERMISSIONS.PRODUCTS_UPDATE,
      PERMISSIONS.PRODUCTS_ADJUST_STOCK,
      PERMISSIONS.REPORTS_VIEW,
    ],
  },
];

function toRoleSlug(displayName: string): string {
  return displayName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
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
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<Set<PermissionKey>>(() => new Set());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const groupedPermissions = useMemo(
    () => groupPermissionsByModule(permissions),
    [permissions],
  );

  function togglePermission(key: PermissionKey, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  function toggleModuleAll(
    perms: readonly PermissionCatalogItem[],
    checked: boolean,
  ) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const perm of perms) {
        if (checked) next.add(perm.key);
        else next.delete(perm.key);
      }
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedName = displayName.trim();
    const roleSlug = toRoleSlug(trimmedName);

    if (trimmedName.length < 2 || roleSlug.length < 2) {
      setErrorMessage("Enter a role name with at least 2 letters or numbers.");
      return;
    }

    try {
      const result = await createMutation.mutateAsync({
        name: roleSlug,
        displayName: trimmedName,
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

        <div className="space-y-1.5">
          <Label htmlFor="role-display-name">Role Name</Label>
          <Input
            id="role-display-name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Cashier or Shift Lead"
            className="h-10 bg-background"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="role-description">Description (Optional)</Label>
          <Textarea
            id="role-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description of what this role does"
            className="bg-background"
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>Permissions ({selected.size} selected)</Label>
            <div className="flex flex-wrap items-center gap-1.5">
              {ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setSelected(new Set(preset.permissions))}
                  className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  {preset.label}
                </button>
              ))}
              {selected.size > 0 ? (
                <button
                  type="button"
                  onClick={() => setSelected(new Set())}
                  className="rounded-full px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-destructive"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>

          <PermissionsAccordion
            groupedPermissions={groupedPermissions}
            selected={selected}
            onTogglePermission={togglePermission}
            onToggleModuleAll={toggleModuleAll}
            compact
            scrollAreaClassName="h-60"
          />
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
            Create New Role
          </DialogTitle>
          <DialogDescription>
            Name the new role and turn on what this staff role can access.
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
