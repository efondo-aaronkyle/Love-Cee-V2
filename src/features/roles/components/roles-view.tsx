"use client";

import { useMemo, useState } from "react";
import { Loader2, Lock, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AnimatedContent,
  PAGE_ENTRANCE_PROPS,
} from "@/components/reactbits/animated-content";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionGate } from "@/components/shared/permission-gate";
import { RolesMatrixSkeleton } from "@/components/shared/skeleton-patterns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { trackEntityView } from "@/features/audit-logs/lib/track-view";
import {
  useDeleteRole,
  useRolesAndPermissions,
  useUpdateRole,
} from "@/features/roles/hooks/use-roles";
import type {
  PermissionCatalogItem,
  RoleItem,
} from "@/features/roles/types";
import { ApiClientError } from "@/lib/api-client";
import {
  PERMISSIONS,
  SYSTEM_ROLES,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { CreateRoleDialog } from "./create-role-dialog";

const EMPTY_ROLES: RoleItem[] = [];
const EMPTY_CATALOG: PermissionCatalogItem[] = [];

const MODULE_LABELS: Record<string, string> = {
  products: "Inventory & Products",
  orders: "POS & Orders",
  dashboard: "Dashboard",
  reports: "Reports",
  audit_logs: "Audit Logs",
  users: "Staff Users",
  roles: "Roles & Permissions",
};

interface RoleEditorProps {
  role: RoleItem;
  groupedPermissions: readonly [string, PermissionCatalogItem[]][];
  canUpdate: boolean;
  canDelete: boolean;
  actorPermissions: readonly PermissionKey[];
  actorIsSuperadmin: boolean;
  onRequestDelete: (role: RoleItem) => void;
}

function RoleEditor({
  role,
  groupedPermissions,
  canUpdate,
  canDelete,
  actorPermissions,
  actorIsSuperadmin,
  onRequestDelete,
}: RoleEditorProps) {
  const updateMutation = useUpdateRole();
  const [displayName, setDisplayName] = useState(role.displayName);
  const [description, setDescription] = useState(role.description ?? "");
  const [selected, setSelected] = useState<Set<PermissionKey>>(
    () => new Set(role.permissionKeys),
  );

  const isLockedSuperadmin = role.name === SYSTEM_ROLES.SUPERADMIN;
  const isEditable = canUpdate && !isLockedSuperadmin;
  const actorPermSet = useMemo(
    () => new Set<string>(actorPermissions),
    [actorPermissions],
  );

  function togglePermission(key: PermissionKey, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  async function handleSave() {
    try {
      await updateMutation.mutateAsync({
        id: role.id,
        input: {
          displayName: displayName.trim(),
          description: description.trim() || null,
          permissionKeys: Array.from(selected),
        },
      });
      toast.success(`Saved permissions for ${displayName.trim()}`);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Unable to save role changes.",
      );
    }
  }

  return (
    <div className="space-y-5 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-xl font-semibold text-foreground">
              {role.displayName}
            </h2>
            <span className="font-mono text-xs text-muted-foreground">
              ({role.name})
            </span>
            {role.isSystem ? (
              <Badge className="bg-accent text-[11px] text-accent-foreground hover:bg-accent">
                System
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {role.userCount}{" "}
            {role.userCount === 1 ? "assigned staff member" : "assigned staff members"}{" "}
            · {selected.size} active permissions
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canDelete && !role.isSystem ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onRequestDelete(role)}
              className="h-10 gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete Role
            </Button>
          ) : null}

          {isEditable ? (
            <Button
              type="button"
              disabled={updateMutation.isPending}
              onClick={handleSave}
              className="h-10 gap-2 bg-primary px-4 text-primary-foreground hover:bg-primary-hover"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                <>
                  <Save className="size-4" aria-hidden="true" />
                  Save Changes
                </>
              )}
            </Button>
          ) : null}
        </div>
      </div>

      {isLockedSuperadmin ? (
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-secondary/50 px-3.5 py-2.5 text-xs text-muted-foreground">
          <Lock className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            The built-in <strong>Super Admin</strong> role always retains full
            system permissions and cannot be restricted.
          </span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="edit-role-display">Display Name</Label>
          <Input
            id="edit-role-display"
            value={displayName}
            disabled={!isEditable}
            onChange={(e) => setDisplayName(e.target.value)}
            className="h-10 bg-background"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="edit-role-desc">Description</Label>
          <Input
            id="edit-role-desc"
            value={description}
            disabled={!isEditable}
            onChange={(e) => setDescription(e.target.value)}
            className="h-10 bg-background"
          />
        </div>
      </div>

      {/* Grouped Permission Matrix */}
      <div className="space-y-4">
        {groupedPermissions.map(([moduleKey, perms]) => (
          <div
            key={moduleKey}
            className="overflow-hidden rounded-lg border border-border bg-background/70"
          >
            <div className="border-b border-border bg-secondary/45 px-4 py-2">
              <h3 className="text-xs font-semibold tracking-wide text-foreground uppercase">
                {MODULE_LABELS[moduleKey] ?? moduleKey}
              </h3>
            </div>
            <ul className="divide-y divide-border/60">
              {perms.map((perm) => {
                const isGranted = selected.has(perm.key);
                const cannotGrant =
                  !actorIsSuperadmin && !actorPermSet.has(perm.key);

                return (
                  <li
                    key={perm.key}
                    className="flex items-center justify-between gap-4 px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium text-foreground">
                        {perm.key}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {perm.description}
                      </p>
                    </div>
                    <Switch
                      checked={isGranted}
                      disabled={!isEditable || cannotGrant}
                      onCheckedChange={(checked) =>
                        togglePermission(perm.key, checked)
                      }
                      aria-label={`Toggle ${perm.key}`}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

interface RolesViewProps {
  currentRoleName: string;
  permissions: readonly PermissionKey[];
}

export function RolesView({ currentRoleName, permissions }: RolesViewProps) {
  const rolesQuery = useRolesAndPermissions();
  const deleteMutation = useDeleteRole();

  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deletingRole, setDeletingRole] = useState<RoleItem | null>(null);

  const actorIsSuperadmin = currentRoleName === SYSTEM_ROLES.SUPERADMIN;
  const canUpdate = hasPermission(permissions, PERMISSIONS.ROLES_UPDATE);
  const canDelete = hasPermission(permissions, PERMISSIONS.ROLES_DELETE);

  const roles = rolesQuery.data?.roles ?? EMPTY_ROLES;
  const catalog = rolesQuery.data?.permissions ?? EMPTY_CATALOG;

  const activeRole =
    roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null;

  const groupedPermissions = useMemo(() => {
    const map = new Map<string, PermissionCatalogItem[]>();
    for (const perm of catalog) {
      const list = map.get(perm.module) ?? [];
      list.push(perm);
      map.set(perm.module, list);
    }
    return Array.from(map.entries());
  }, [catalog]);

  async function handleConfirmDelete() {
    if (!deletingRole) return;
    try {
      await deleteMutation.mutateAsync(deletingRole.id);
      toast.success(`Deleted role "${deletingRole.displayName}"`);
      setDeletingRole(null);
      setSelectedRoleId(null);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Unable to delete role.",
      );
    }
  }

  return (
    <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        description="Configure granular module access across Love Cee staff roles. Changes take effect immediately."
        actions={
          <PermissionGate
            granted={permissions}
            permission={PERMISSIONS.ROLES_CREATE}
          >
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="h-11 gap-2 bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              <Plus className="size-4" aria-hidden="true" />
              New Role
            </Button>
          </PermissionGate>
        }
      />

      {rolesQuery.isError ? (
        <ErrorState
          message={
            rolesQuery.error instanceof Error
              ? rolesQuery.error.message
              : "Unable to load roles."
          }
          onRetry={() => rolesQuery.refetch()}
        />
      ) : rolesQuery.isLoading ? (
        <RolesMatrixSkeleton />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[280px_1fr]">
          {/* Role List */}
          <aside
            aria-label="Roles list"
            className="overflow-hidden rounded-xl border border-border bg-card"
          >
            <div className="border-b border-border bg-secondary/45 px-4 py-3">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Staff Roles ({roles.length})
              </p>
            </div>
            <ul className="divide-y divide-border/70">
              {roles.map((role) => {
                const isSelected = activeRole?.id === role.id;
                return (
                  <li key={role.id}>
                    <button
                      type="button"
                      onClick={() => {
                        trackEntityView("role", role.id);
                        setSelectedRoleId(role.id);
                      }}
                      className={cn(
                        "flex w-full flex-col gap-1 px-4 py-3.5 text-left transition-colors",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "hover:bg-secondary/60",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm">
                          {role.displayName}
                        </span>
                        <span
                          className={cn(
                            "font-mono text-xs tabular-nums",
                            isSelected
                              ? "text-primary-foreground/85"
                              : "text-muted-foreground",
                          )}
                        >
                          {role.permissionKeys.length} perms
                        </span>
                      </div>
                      <span
                        className={cn(
                          "font-mono text-xs tabular-nums",
                          isSelected
                            ? "text-primary-foreground/80"
                            : "text-muted-foreground",
                        )}
                      >
                        {role.userCount}{" "}
                        {role.userCount === 1 ? "user" : "users"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          {/* Permission Matrix Editor */}
          {activeRole ? (
            <RoleEditor
              key={`${activeRole.id}-${activeRole.permissionKeys.join(",")}`}
              role={activeRole}
              groupedPermissions={groupedPermissions}
              canUpdate={canUpdate}
              canDelete={canDelete}
              actorPermissions={permissions}
              actorIsSuperadmin={actorIsSuperadmin}
              onRequestDelete={setDeletingRole}
            />
          ) : null}
        </div>
      )}

      <CreateRoleDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        permissions={catalog}
        onCreated={(roleId) => setSelectedRoleId(roleId)}
      />

      <ConfirmDialog
        open={deletingRole !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingRole(null);
        }}
        title={`Delete role "${deletingRole?.displayName ?? ""}"?`}
        description="This permanently removes the custom role. Roles with assigned staff accounts cannot be deleted."
        confirmLabel="Delete Role"
        icon={Trash2}
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </AnimatedContent>
  );
}
