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
import { Textarea } from "@/components/ui/textarea";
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
import {
  PermissionsAccordion,
  groupPermissionsByModule,
} from "./permissions-accordion";

const EMPTY_ROLES: RoleItem[] = [];
const EMPTY_CATALOG: PermissionCatalogItem[] = [];

interface RoleEditorProps {
  role: RoleItem;
  totalPermissionsCount: number;
  groupedPermissions: readonly [string, PermissionCatalogItem[]][];
  canUpdate: boolean;
  canDelete: boolean;
  actorPermissions: readonly PermissionKey[];
  actorIsSuperadmin: boolean;
  onRequestDelete: (role: RoleItem) => void;
}

function RoleEditor({
  role,
  totalPermissionsCount,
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

  function canGrantPermission(key: PermissionKey): boolean {
    return actorIsSuperadmin || actorPermSet.has(key);
  }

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
        if (!canGrantPermission(perm.key)) continue;
        if (checked) next.add(perm.key);
        else next.delete(perm.key);
      }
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
            {role.isSystem ? (
              <Badge className="bg-accent text-[11px] text-accent-foreground hover:bg-accent">
                Built-in
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {role.userCount}{" "}
            {role.userCount === 1 ? "staff member" : "staff members"} ·{" "}
            {selected.size} of {totalPermissionsCount} permissions enabled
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
            <strong>Super Admin</strong> always has full access to everything
            and cannot be changed.
          </span>
        </div>
      ) : null}

      <div className="space-y-4">
        <div className="space-y-1.5 sm:max-w-sm">
          <Label htmlFor="edit-role-display">Role Name</Label>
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
          <Textarea
            id="edit-role-desc"
            rows={2}
            value={description}
            disabled={!isEditable}
            onChange={(e) => setDescription(e.target.value)}
            className="bg-background"
          />
        </div>
      </div>

      <PermissionsAccordion
        groupedPermissions={groupedPermissions}
        selected={selected}
        onTogglePermission={togglePermission}
        onToggleModuleAll={toggleModuleAll}
        disabled={!isEditable}
        canGrantPermission={canGrantPermission}
      />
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

  const groupedPermissions = useMemo(
    () => groupPermissionsByModule(catalog),
    [catalog],
  );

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
        description="Choose what each staff role can view and manage."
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
                        <span className="text-sm font-medium">
                          {role.displayName}
                        </span>
                        <span
                          className={cn(
                            "text-xs tabular-nums",
                            isSelected
                              ? "text-primary-foreground/85"
                              : "text-muted-foreground",
                          )}
                        >
                          {role.permissionKeys.length} permissions
                        </span>
                      </div>
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          isSelected
                            ? "text-primary-foreground/80"
                            : "text-muted-foreground",
                        )}
                      >
                        {role.userCount}{" "}
                        {role.userCount === 1 ? "staff member" : "staff members"}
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
              totalPermissionsCount={catalog.length}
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
        description="Permanently deletes this role. You can only delete roles with no staff assigned."
        confirmLabel="Delete Role"
        icon={Trash2}
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </AnimatedContent>
  );
}
