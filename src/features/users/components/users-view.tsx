"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Search, UserCheck, UserX, Users } from "lucide-react";
import { toast } from "sonner";
import { NumberTicker } from "@/components/magicui/number-ticker";
import {
  AnimatedContent,
  PAGE_ENTRANCE_PROPS,
} from "@/components/reactbits/animated-content";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  DataTable,
  type DataTableColumnDef,
} from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionGate } from "@/components/shared/permission-gate";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { trackEntityView } from "@/features/audit-logs/lib/track-view";
import {
  useDeactivateUser,
  useRolesCatalog,
  useUsers,
} from "@/features/users/hooks/use-users";
import type { StaffUserItem } from "@/features/users/types";
import { ApiClientError } from "@/lib/api-client";
import { formatShopDateTime } from "@/lib/format";
import {
  PERMISSIONS,
  SYSTEM_ROLES,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import { UserFormDialog } from "./user-form-dialog";

const EMPTY_USERS: StaffUserItem[] = [];

interface UsersViewProps {
  currentUserId: number;
  currentRoleName: string;
  permissions: readonly PermissionKey[];
}

export function UsersView({
  currentUserId,
  currentRoleName,
  permissions,
}: UsersViewProps) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffUserItem | null>(null);
  const [deactivatingUser, setDeactivatingUser] =
    useState<StaffUserItem | null>(null);

  const actorIsSuperadmin = currentRoleName === SYSTEM_ROLES.SUPERADMIN;
  const canCreate = hasPermission(permissions, PERMISSIONS.USERS_CREATE);
  const canUpdate = hasPermission(permissions, PERMISSIONS.USERS_UPDATE);
  const canDelete = hasPermission(permissions, PERMISSIONS.USERS_DELETE);

  const usersQuery = useUsers({ search, status });
  const rolesQuery = useRolesCatalog(canCreate || canUpdate);
  const deactivateMutation = useDeactivateUser();

  const items = usersQuery.data?.items ?? EMPTY_USERS;
  const summary = usersQuery.data?.summary;
  const roles = rolesQuery.data?.roles ?? [];

  async function handleConfirmDeactivate() {
    if (!deactivatingUser) return;
    try {
      await deactivateMutation.mutateAsync(deactivatingUser.id);
      toast.success(`Deactivated @${deactivatingUser.username}`);
      setDeactivatingUser(null);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Unable to deactivate staff account.",
      );
    }
  }

  const columns = useMemo<DataTableColumnDef<StaffUserItem>[]>(
    () => [
      {
        accessorKey: "fullName",
        header: "Staff Member",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">
              {row.original.fullName}
              {row.original.id === currentUserId ? (
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                  (You)
                </span>
              ) : null}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              @{row.original.username} · {row.original.email}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "roleDisplayName",
        header: "Role",
        meta: { align: "center" },
        cell: ({ row }) => (
          <Badge className="bg-accent text-xs font-medium text-accent-foreground hover:bg-accent">
            {row.original.roleDisplayName}
          </Badge>
        ),
      },
      {
        accessorKey: "isActive",
        header: "Status",
        meta: { align: "center" },
        enableSorting: false,
        cell: ({ row }) => (
          <StatusBadge
            status={row.original.isActive ? "active" : "inactive"}
          />
        ),
      },
      {
        accessorKey: "lastLoginAt",
        header: "Last Sign In",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {row.original.lastLoginAt
              ? formatShopDateTime(row.original.lastLoginAt)
              : "Never"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        meta: { align: "center" },
        enableSorting: false,
        cell: ({ row }) => {
          const staff = row.original;
          const lockedSuperadmin =
            staff.roleName === SYSTEM_ROLES.SUPERADMIN && !actorIsSuperadmin;
          const isSelf = staff.id === currentUserId;

          return (
            <div className="flex items-center justify-center gap-1.5">
              {canUpdate && !lockedSuperadmin ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-9"
                  aria-label={`Edit ${staff.fullName}`}
                  title="Edit staff"
                  onClick={() => {
                    trackEntityView("user", staff.id);
                    setEditingUser(staff);
                    setFormOpen(true);
                  }}
                >
                  <Pencil className="size-4" aria-hidden="true" />
                </Button>
              ) : null}

              {canDelete &&
              staff.isActive &&
              !isSelf &&
              !lockedSuperadmin ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-9 text-muted-foreground hover:text-destructive"
                  aria-label={`Deactivate ${staff.fullName}`}
                  title="Deactivate staff"
                  onClick={() => setDeactivatingUser(staff)}
                >
                  <UserX className="size-4" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [actorIsSuperadmin, canDelete, canUpdate, currentUserId],
  );

  return (
    <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-6">
      <PageHeader
        title="Staff Users"
        description="Add staff accounts, assign roles, and manage access."
        actions={
          <PermissionGate
            granted={permissions}
            permission={PERMISSIONS.USERS_CREATE}
          >
            <Button
              type="button"
              onClick={() => {
                setEditingUser(null);
                setFormOpen(true);
              }}
              className="h-11 gap-2 bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add Staff
            </Button>
          </PermissionGate>
        }
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Staff"
          value={<NumberTicker value={summary?.totalUsers ?? 0} />}
          hint="All registered accounts"
          icon={<Users className="size-4" />}
          isLoading={usersQuery.isLoading}
        />
        <StatCard
          label="Active Accounts"
          value={<NumberTicker value={summary?.activeUsers ?? 0} />}
          hint="Can sign in right now"
          icon={<UserCheck className="size-4" />}
          isLoading={usersQuery.isLoading}
        />
        <StatCard
          label="Deactivated"
          value={<NumberTicker value={summary?.inactiveUsers ?? 0} />}
          hint="Sign-in disabled"
          icon={<UserX className="size-4" />}
          isLoading={usersQuery.isLoading}
        />
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff..."
            aria-label="Search staff users"
            className="h-11 bg-card pl-9"
          />
        </div>

        <Select
          value={status}
          onValueChange={(value) => {
            if (value) setStatus(value as "all" | "active" | "inactive");
          }}
        >
          <SelectTrigger aria-label="Account status" className="h-11 w-36 bg-card">
            <SelectValue>
              {status === "all"
                ? "All Accounts"
                : status === "active"
                  ? "Active"
                  : "Inactive"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Accounts</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={items}
        isLoading={usersQuery.isLoading}
        errorMessage={
          usersQuery.error instanceof Error ? usersQuery.error.message : null
        }
        onRetry={() => usersQuery.refetch()}
        emptyTitle="No staff accounts found"
        emptyDescription="Try a different search or filter, or add a new staff member."
        emptyIcon={<Users className="size-4" />}
      />

      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        roles={roles}
        editingUser={editingUser}
        currentUserId={currentUserId}
        actorIsSuperadmin={actorIsSuperadmin}
      />

      <ConfirmDialog
        open={deactivatingUser !== null}
        onOpenChange={(open) => {
          if (!open) setDeactivatingUser(null);
        }}
        title={`Deactivate ${deactivatingUser?.fullName ?? "staff account"}?`}
        description="Signs this person out right away and stops them from signing in. Past orders and activity stay saved."
        confirmLabel="Deactivate Account"
        icon={UserX}
        isPending={deactivateMutation.isPending}
        onConfirm={handleConfirmDeactivate}
      />
    </AnimatedContent>
  );
}
