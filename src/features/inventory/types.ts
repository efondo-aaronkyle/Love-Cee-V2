import type { StockStatus } from "./schemas";

export interface CategoryOption {
  id: number;
  name: string;
  slug: string;
  skuPrefix: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
}

export interface ProductItem {
  id: number;
  sku: string;
  name: string;
  description: string | null;
  categoryId: number;
  categoryName: string;
  priceCents: number;
  stockQuantity: number;
  lowStockThreshold: number;
  isActive: boolean;
  status: StockStatus;
  updatedAt: string;
}

export interface InventorySummaryMetrics {
  activeSkuCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalUnitsInStock: number;
  totalValuationCents: number;
}

export interface ProductListResponse {
  items: ProductItem[];
  summary: InventorySummaryMetrics;
}

export interface InventoryMovementItem {
  id: number;
  type: "initial" | "sale" | "restock" | "adjustment" | "void_restore";
  quantityDelta: number;
  stockBefore: number;
  stockAfter: number;
  note: string | null;
  actorName: string | null;
  createdAt: string;
}
