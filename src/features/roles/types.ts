import type { PermissionKey } from "@/lib/permissions";

export interface PermissionCatalogItem {
  id: number;
  key: PermissionKey;
  module: string;
  description: string;
}

export interface RoleItem {
  id: number;
  name: string;
  displayName: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  permissionKeys: PermissionKey[];
  createdAt: string;
}

export interface RolesAndPermissionsResponse {
  roles: RoleItem[];
  permissions: PermissionCatalogItem[];
}
