import "server-only";
import { and, asc, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import { computeProfitSummary } from "@/features/expenses/lib/format";
import type {
  CategoryValuationItem,
  DailySalesPoint,
  DashboardSummaryResponse,
  InventoryValuationReportResponse,
  InventoryValuationRow,
  PaymentBreakdownItem,
  ProductPerformanceReportResponse,
  ProductPerformanceRow,
  SalesReportResponse,
  TopProductMetric,
} from "@/features/orders/types";
import type { RecordedPaymentMethod } from "@/features/pos/schemas";
import {
  formatUtcToShopBusinessDate,
  resolveBusinessDateBounds,
} from "@/lib/date-range";
import { getServerEnv } from "@/lib/env";
import { getDb } from "@/server/db";
import { categories, orderItems, orders, products } from "@/server/db/schema";
import { getExpensesTotalForDateRange } from "@/server/services/expense.service";

interface DateRangeInput {
  from?: string;
  to?: string;
}

interface RawOrderData {
  id: number;
  status: "completed" | "voided";
  paymentMethod: RecordedPaymentMethod;
  discountCents: number;
  totalCents: number;
  createdAt: Date;
}

interface RawOrderItemData {
  orderId: number;
  productId: number;
  productSku: string;
  productName: string;
  quantity: number;
  lineTotalCents: number;
}

async function fetchOrdersAndItems(range: DateRangeInput): Promise<{
  timeZone: string;
  orderRows: RawOrderData[];
  completedItems: RawOrderItemData[];
}> {
  const db = getDb();
  const { SHOP_TIMEZONE } = getServerEnv();
  const { startUtc, endUtcExclusive } = resolveBusinessDateBounds(
    range.from,
    range.to,
    SHOP_TIMEZONE,
  );

  const conditions = [];
  if (startUtc) conditions.push(gte(orders.createdAt, startUtc));
  if (endUtcExclusive) conditions.push(lt(orders.createdAt, endUtcExclusive));

  const orderRows = await db
    .select({
      id: orders.id,
      status: orders.status,
      paymentMethod: orders.paymentMethod,
      discountCents: orders.discountCents,
      totalCents: orders.totalCents,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(orders.createdAt));

  const completedOrderIds = orderRows
    .filter((row) => row.status === "completed")
    .map((row) => row.id);

  const completedItems =
    completedOrderIds.length > 0
      ? await db
          .select({
            orderId: orderItems.orderId,
            productId: orderItems.productId,
            productSku: orderItems.productSku,
            productName: orderItems.productName,
            quantity: orderItems.quantity,
            lineTotalCents: orderItems.lineTotalCents,
          })
          .from(orderItems)
          .where(inArray(orderItems.orderId, completedOrderIds))
      : [];

  return { timeZone: SHOP_TIMEZONE, orderRows, completedItems };
}

function aggregateSalesMetrics(
  timeZone: string,
  orderRows: readonly RawOrderData[],
  completedItems: readonly RawOrderItemData[],
) {
  let totalRevenueCents = 0;
  let totalDiscountCents = 0;
  let completedOrders = 0;
  let voidedOrders = 0;
  let totalUnitsSold = 0;

  const dailyMap = new Map<string, DailySalesPoint>();
  const paymentMap = new Map<RecordedPaymentMethod, PaymentBreakdownItem>([
    ["cash", { method: "cash", orderCount: 0, revenueCents: 0 }],
    ["gcash", { method: "gcash", orderCount: 0, revenueCents: 0 }],
  ]);
  const orderDateById = new Map<number, string>();

  for (const row of orderRows) {
    if (row.status === "voided") {
      voidedOrders += 1;
      continue;
    }

    completedOrders += 1;
    totalRevenueCents += row.totalCents;
    totalDiscountCents += row.discountCents;

    const businessDate = formatUtcToShopBusinessDate(row.createdAt, timeZone);
    orderDateById.set(row.id, businessDate);

    const existingDay = dailyMap.get(businessDate) ?? {
      date: businessDate,
      revenueCents: 0,
      orderCount: 0,
      unitsSold: 0,
    };
    existingDay.revenueCents += row.totalCents;
    existingDay.orderCount += 1;
    dailyMap.set(businessDate, existingDay);

    const paymentEntry = paymentMap.get(row.paymentMethod) ?? {
      method: row.paymentMethod,
      orderCount: 0,
      revenueCents: 0,
    };
    paymentEntry.orderCount += 1;
    paymentEntry.revenueCents += row.totalCents;
    paymentMap.set(row.paymentMethod, paymentEntry);
  }

  const productMap = new Map<
    number,
    TopProductMetric & { orderIds: Set<number> }
  >();

  for (const item of completedItems) {
    totalUnitsSold += item.quantity;

    const dayKey = orderDateById.get(item.orderId);
    if (dayKey) {
      const dayEntry = dailyMap.get(dayKey);
      if (dayEntry) {
        dayEntry.unitsSold += item.quantity;
      }
    }

    const existingProd = productMap.get(item.productId);
    if (existingProd) {
      existingProd.unitsSold += item.quantity;
      existingProd.revenueCents += item.lineTotalCents;
      existingProd.orderIds.add(item.orderId);
    } else {
      productMap.set(item.productId, {
        productId: item.productId,
        productSku: item.productSku,
        productName: item.productName,
        unitsSold: item.quantity,
        revenueCents: item.lineTotalCents,
        orderCount: 0,
        orderIds: new Set([item.orderId]),
      });
    }
  }

  const averageOrderValueCents =
    completedOrders > 0 ? Math.round(totalRevenueCents / completedOrders) : 0;

  const dailyTrend = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  const productsRanked: TopProductMetric[] = Array.from(productMap.values())
    .map((entry) => ({
      productId: entry.productId,
      productSku: entry.productSku,
      productName: entry.productName,
      unitsSold: entry.unitsSold,
      revenueCents: entry.revenueCents,
      orderCount: entry.orderIds.size,
    }))
    .sort((a, b) => b.revenueCents - a.revenueCents || b.unitsSold - a.unitsSold);

  const paymentBreakdown = Array.from(paymentMap.values());

  return {
    totalRevenueCents,
    totalDiscountCents,
    completedOrders,
    voidedOrders,
    averageOrderValueCents,
    totalUnitsSold,
    dailyTrend,
    productsRanked,
    paymentBreakdown,
  };
}

export async function getDashboardSummary(
  range: DateRangeInput,
): Promise<DashboardSummaryResponse> {
  const { timeZone, orderRows, completedItems } =
    await fetchOrdersAndItems(range);
  const metrics = aggregateSalesMetrics(timeZone, orderRows, completedItems);

  return {
    kpis: {
      totalRevenueCents: metrics.totalRevenueCents,
      completedOrders: metrics.completedOrders,
      voidedOrders: metrics.voidedOrders,
      averageOrderValueCents: metrics.averageOrderValueCents,
      totalUnitsSold: metrics.totalUnitsSold,
    },
    dailyTrend: metrics.dailyTrend,
    topProducts: metrics.productsRanked.slice(0, 5),
    paymentBreakdown: metrics.paymentBreakdown,
  };
}

export async function getSalesReport(
  range: DateRangeInput,
): Promise<SalesReportResponse> {
  const [{ timeZone, orderRows, completedItems }, expenseSummary] =
    await Promise.all([
      fetchOrdersAndItems(range),
      getExpensesTotalForDateRange(range),
    ]);
  const metrics = aggregateSalesMetrics(timeZone, orderRows, completedItems);
  const profit = computeProfitSummary(
    metrics.totalRevenueCents,
    expenseSummary.totalExpensesCents,
  );

  return {
    summary: {
      totalRevenueCents: metrics.totalRevenueCents,
      totalExpensesCents: profit.totalExpensesCents,
      netProfitCents: profit.netProfitCents,
      profitMarginPercent: profit.profitMarginPercent,
      totalDiscountCents: metrics.totalDiscountCents,
      completedOrders: metrics.completedOrders,
      voidedOrders: metrics.voidedOrders,
      averageOrderValueCents: metrics.averageOrderValueCents,
      totalUnitsSold: metrics.totalUnitsSold,
    },
    dailyRows: [...metrics.dailyTrend].reverse(),
    paymentBreakdown: metrics.paymentBreakdown,
  };
}

export async function getProductPerformanceReport(
  range: DateRangeInput,
): Promise<ProductPerformanceReportResponse> {
  const { timeZone, orderRows, completedItems } =
    await fetchOrdersAndItems(range);
  const metrics = aggregateSalesMetrics(timeZone, orderRows, completedItems);

  const grossItemRevenue = metrics.productsRanked.reduce(
    (sum, item) => sum + item.revenueCents,
    0,
  );

  const rows: ProductPerformanceRow[] = metrics.productsRanked.map((item) => ({
    ...item,
    revenueSharePercent:
      grossItemRevenue > 0
        ? Math.round((item.revenueCents / grossItemRevenue) * 1000) / 10
        : 0,
  }));

  return {
    totalRevenueCents: grossItemRevenue,
    totalUnitsSold: metrics.totalUnitsSold,
    rows,
  };
}

export async function getInventoryValuationReport(): Promise<InventoryValuationReportResponse> {
  const db = getDb();

  const productRows = await db
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      categoryName: categories.name,
      priceCents: products.priceCents,
      stockQuantity: products.stockQuantity,
      lowStockThreshold: products.lowStockThreshold,
    })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(and(eq(products.isActive, true), isNull(products.deletedAt)))
    .orderBy(asc(categories.sortOrder), asc(products.name));

  let totalUnits = 0;
  let totalValuationCents = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  const categoryMap = new Map<string, CategoryValuationItem>();

  const rows: InventoryValuationRow[] = productRows.map((row) => {
    const valuationCents = row.priceCents * row.stockQuantity;
    totalUnits += row.stockQuantity;
    totalValuationCents += valuationCents;

    let status: InventoryValuationRow["status"] = "healthy";
    if (row.stockQuantity === 0) {
      status = "out_of_stock";
      outOfStockCount += 1;
    } else if (row.stockQuantity <= row.lowStockThreshold) {
      status = "low_stock";
      lowStockCount += 1;
    }

    const catEntry = categoryMap.get(row.categoryName) ?? {
      categoryName: row.categoryName,
      skuCount: 0,
      totalUnits: 0,
      valuationCents: 0,
    };
    catEntry.skuCount += 1;
    catEntry.totalUnits += row.stockQuantity;
    catEntry.valuationCents += valuationCents;
    categoryMap.set(row.categoryName, catEntry);

    return {
      ...row,
      valuationCents,
      status,
    };
  });

  const byCategory = Array.from(categoryMap.values()).sort(
    (a, b) => b.valuationCents - a.valuationCents,
  );

  return {
    summary: {
      activeSkuCount: rows.length,
      totalUnits,
      totalValuationCents,
      lowStockCount,
      outOfStockCount,
    },
    byCategory,
    rows,
  };
}
