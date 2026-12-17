import type { PermissionKey } from "@/lib/permissions";

export interface AuthUser {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: {
    id: number;
    name: string;
    displayName: string;
  };
  permissions: PermissionKey[];
}

export interface LowStockAlertItem {
  id: number;
  sku: string;
  name: string;
  categoryName: string;
  stockQuantity: number;
  lowStockThreshold: number;
  status: "out_of_stock" | "low_stock";
}

export interface LowStockAlertSummary {
  totalAlerts: number;
  outOfStockCount: number;
  lowStockCount: number;
  items: LowStockAlertItem[];
}
