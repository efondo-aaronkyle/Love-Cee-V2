"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2, Save, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { RoleItem } from "@/features/roles/types";
import {
  useCreateUser,
  useUpdateUser,
} from "@/features/users/hooks/use-users";
import type { StaffUserItem } from "@/features/users/types";
import { ApiClientError } from "@/lib/api-client";
import { SYSTEM_ROLES } from "@/lib/permissions";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface UserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: readonly RoleItem[];
  editingUser: StaffUserItem | null;
  currentUserId: number;
  actorIsSuperadmin: boolean;
}

function UserFormBody({
  roles,
  editingUser,
  currentUserId,
  actorIsSuperadmin,
  onClose,
}: {
  roles: readonly RoleItem[];
  editingUser: StaffUserItem | null;
  currentUserId: number;
  actorIsSuperadmin: boolean;
  onClose: () => void;
}) {
  const isEditing = editingUser !== null;
  const isSelf = editingUser?.id === currentUserId;
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();

  const assignableRoles = roles.filter(
    (role) => actorIsSuperadmin || role.name !== SYSTEM_ROLES.SUPERADMIN,
  );
  // Default new staff accounts to a non-superadmin role (least privilege) so nobody accidentally assigns Super Admin.
  const defaultNewRole =
    assignableRoles.find((role) => role.name === SYSTEM_ROLES.ADMIN) ??
    assignableRoles.find((role) => role.name !== SYSTEM_ROLES.SUPERADMIN) ??
    assignableRoles[0];

  const [fullName, setFullName] = useState(editingUser?.fullName ?? "");
  const [username, setUsername] = useState(editingUser?.username ?? "");
  const [email, setEmail] = useState(editingUser?.email ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [roleId, setRoleId] = useState(
    editingUser
      ? String(editingUser.roleId)
      : defaultNewRole
        ? String(defaultNewRole.id)
        : "",
  );
  const [isActive, setIsActive] = useState(editingUser?.isActive ?? true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isPending = createMutation.isPending || updateMutation.isPending;

  const selectedRoleLabel =
    roles.find((r) => String(r.id) === roleId)?.displayName ?? "Select role";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsedRoleId = Number(roleId);
    if (!Number.isSafeInteger(parsedRoleId) || parsedRoleId <= 0) {
      setErrorMessage("Please select a valid staff role.");
      return;
    }

    if (!isEditing && password.length < 8) {
      setErrorMessage("Password must be at least 8 characters.");
      return;
    }

    try {
      if (isEditing && editingUser) {
        await updateMutation.mutateAsync({
          id: editingUser.id,
          input: {
            fullName: fullName.trim(),
            username: username.trim().toLowerCase(),
            email: email.trim().toLowerCase(),
            password: password.trim() || undefined,
            roleId: parsedRoleId,
            isActive,
          },
        });
        toast.success(`Updated staff account @${username.trim().toLowerCase()}`);
      } else {
        await createMutation.mutateAsync({
          fullName: fullName.trim(),
          username: username.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          password,
          roleId: parsedRoleId,
        });
        toast.success(`Created staff account @${username.trim().toLowerCase()}`);
      }

      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : "Unable to save staff account.",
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
        <Label htmlFor="staff-fullname">Full Name</Label>
        <Input
          id="staff-fullname"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="e.g. Maria Santos"
          className="h-10 bg-background"
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="staff-username">Username</Label>
          <Input
            id="staff-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. maria.santos"
            className="h-10 bg-background font-mono"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="staff-role">Assigned Role</Label>
          <Select
            value={roleId}
            disabled={isSelf}
            onValueChange={(value) => {
              if (value) setRoleId(value);
            }}
          >
            <SelectTrigger id="staff-role" className="h-10 w-full bg-background">
              <SelectValue>{selectedRoleLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {assignableRoles.map((role) => (
                <SelectItem key={role.id} value={String(role.id)}>
                  {role.displayName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="staff-email">Email Address</Label>
        <Input
          id="staff-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="maria@example.com"
          className="h-10 bg-background"
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="staff-password">
          {isEditing ? "New Password (Optional)" : "Password"}
        </Label>
        <div className="relative">
          <Input
            id="staff-password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              isEditing
                ? "Leave blank to keep current password"
                : "At least 8 characters"
            }
            className="h-10 bg-background pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute top-1/2 right-2.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {showPassword ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {isEditing && !isSelf ? (
        <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/40 px-3.5 py-2.5">
          <div>
            <Label htmlFor="staff-active" className="text-sm font-medium">
              Account Active
            </Label>
            <p className="text-xs text-muted-foreground">
              Turn off to sign them out and disable login.
            </p>
          </div>
          <Switch
            id="staff-active"
            checked={isActive}
            onCheckedChange={setIsActive}
          />
        </div>
      ) : null}
      </DialogBody>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={onClose}
          className="h-11 w-full px-5 sm:flex-1"
        >
          Cancel
        </Button>
        <InteractiveHoverButton
          type="submit"
          disabled={isPending}
          icon={
            isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : isEditing ? (
              <Save className="size-4" />
            ) : (
              <UserPlus className="size-4" />
            )
          }
          className="h-11 w-full px-5 sm:flex-1"
        >
          {isPending
            ? "Saving…"
            : isEditing
              ? "Save Changes"
              : "Create Account"}
        </InteractiveHoverButton>
      </DialogFooter>
    </form>
  );
}

export function UserFormDialog({
  open,
  onOpenChange,
  roles,
  editingUser,
  currentUserId,
  actorIsSuperadmin,
}: UserFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {editingUser ? "Edit Staff Account" : "Add Staff Account"}
          </DialogTitle>
          <DialogDescription>
            {editingUser
              ? "Edit account details, change their role, or reset their password."
              : "Create a new login and choose their role."}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <UserFormBody
            key={editingUser ? `edit-${editingUser.id}` : "create-user"}
            roles={roles}
            editingUser={editingUser}
            currentUserId={currentUserId}
            actorIsSuperadmin={actorIsSuperadmin}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
