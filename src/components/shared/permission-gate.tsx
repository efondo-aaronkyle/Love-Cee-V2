import type { ReactNode } from "react";
import {
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";

interface PermissionGateProps {
  granted: ReadonlySet<string> | readonly string[];
  permission?: PermissionKey;
  anyOf?: readonly PermissionKey[];
  allOf?: readonly PermissionKey[];
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * Declarative UI permission guard.
 * Always pair with server-side `requirePermission(...)` checks on API routes and Server Components.
 */
export function PermissionGate({
  granted,
  permission,
  anyOf,
  allOf,
  fallback = null,
  children,
}: PermissionGateProps) {
  if (permission && !hasPermission(granted, permission)) {
    return fallback;
  }

  if (anyOf && !hasAnyPermission(granted, anyOf)) {
    return fallback;
  }

  if (allOf && !hasAllPermissions(granted, allOf)) {
    return fallback;
  }

  return children;
}
