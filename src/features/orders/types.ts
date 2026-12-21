import type { RecordedPaymentMethod } from "@/features/pos/schemas";

export interface OrderHistoryItem {
  id: number;
  receiptNumber: string;
  status: "completed" | "voided";
  paymentMethod: RecordedPaymentMethod;
  itemCount: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  customerName: string | null;
  cashierName: string;
  voidReason: string | null;
  voidedAt: string | null;
  createdAt: string;
}

export interface OrderHistoryResponse {
  items: OrderHistoryItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface DailySalesPoint {
  date: string;
  revenueCents: number;
  orderCount: number;
  unitsSold: number;
}

export interface TopProductMetric {
  productId: number;
  productSku: string;
  productName: string;
  unitsSold: number;
  revenueCents: number;
  orderCount: number;
}

export interface PaymentBreakdownItem {
  method: RecordedPaymentMethod;
  orderCount: number;
  revenueCents: number;
}

export interface DashboardSummaryResponse {
  kpis: {
    totalRevenueCents: number;
    completedOrders: number;
    voidedOrders: number;
    averageOrderValueCents: number;
    totalUnitsSold: number;
  };
  dailyTrend: DailySalesPoint[];
  topProducts: TopProductMetric[];
  paymentBreakdown: PaymentBreakdownItem[];
}

export interface SalesReportResponse {
  summary: {
    totalRevenueCents: number;
    totalExpensesCents: number;
    netProfitCents: number;
    profitMarginPercent: number;
    totalDiscountCents: number;
    completedOrders: number;
    voidedOrders: number;
    averageOrderValueCents: number;
    totalUnitsSold: number;
  };
  dailyRows: DailySalesPoint[];
  paymentBreakdown: PaymentBreakdownItem[];
}

export interface ProductPerformanceRow extends TopProductMetric {
  revenueSharePercent: number;
}

export interface ProductPerformanceReportResponse {
  totalRevenueCents: number;
  totalUnitsSold: number;
  rows: ProductPerformanceRow[];
}

export interface InventoryValuationRow {
  id: number;
  sku: string;
  name: string;
  categoryName: string;
  priceCents: number;
  stockQuantity: number;
  lowStockThreshold: number;
  valuationCents: number;
  status: "healthy" | "low_stock" | "out_of_stock";
}

export interface CategoryValuationItem {
  categoryName: string;
  skuCount: number;
  totalUnits: number;
  valuationCents: number;
}

export interface InventoryValuationReportResponse {
  summary: {
    activeSkuCount: number;
    totalUnits: number;
    totalValuationCents: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  byCategory: CategoryValuationItem[];
  rows: InventoryValuationRow[];
}
