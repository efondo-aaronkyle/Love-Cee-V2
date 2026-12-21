"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  Banknote,
  Boxes,
  Download,
  PackageCheck,
  PackageX,
  Receipt,
  ShoppingBag,
  Tag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { NumberTicker } from "@/components/magicui/number-ticker";
import {
  AnimatedContent,
  PAGE_ENTRANCE_PROPS,
} from "@/components/reactbits/animated-content";
import {
  DataTable,
  type DataTableColumnDef,
} from "@/components/shared/data-table";
import {
  DateRangeFilter,
  type DateRangeValue,
} from "@/components/shared/date-range-filter";
import { PageHeader } from "@/components/shared/page-header";
import {
  ChartSkeleton,
  RankedListSkeleton,
  StatCardSkeleton,
} from "@/components/shared/skeleton-patterns";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatSignedMoney } from "@/features/expenses/lib/format";
import { RevenueTrendChart } from "@/features/dashboard/components/revenue-trend-chart";
import { TopProductsChart } from "./top-products-chart";
import {
  useInventoryValuationReport,
  useProductPerformanceReport,
  useSalesReport,
} from "@/features/dashboard/hooks/use-analytics";
import type { ReportType } from "@/features/orders/schemas";
import type {
  DailySalesPoint,
  InventoryValuationRow,
  ProductPerformanceRow,
} from "@/features/orders/types";
import {
  getTodayBusinessDate,
  shiftBusinessDate,
  toCsvString,
} from "@/lib/date-range";
import { formatMoney, fromMinorUnits } from "@/lib/money";
import { cn } from "@/lib/utils";

const REPORT_TABS: readonly { value: ReportType; label: string }[] = [
  { value: "sales", label: "Sales Report" },
  { value: "products", label: "Product Performance" },
  { value: "inventory", label: "Inventory Valuation" },
];

const EMPTY_SALES_ROWS: DailySalesPoint[] = [];
const EMPTY_PRODUCT_ROWS: ProductPerformanceRow[] = [];
const EMPTY_INVENTORY_ROWS: InventoryValuationRow[] = [];

function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function ReportsView() {
  const [activeTab, setActiveTab] = useState<ReportType>("sales");
  const [dateRange, setDateRange] = useState<DateRangeValue>(() => {
    const today = getTodayBusinessDate();
    return { from: shiftBusinessDate(today, -29), to: today };
  });

  const salesQuery = useSalesReport(dateRange, activeTab === "sales");
  const productQuery = useProductPerformanceReport(
    dateRange,
    activeTab === "products",
  );
  const inventoryQuery = useInventoryValuationReport(activeTab === "inventory");

  const salesColumns = useMemo<DataTableColumnDef<DailySalesPoint>[]>(
    () => [
      {
        accessorKey: "date",
        header: "Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium text-foreground tabular-nums">
            {row.original.date}
          </span>
        ),
      },
      {
        accessorKey: "orderCount",
        header: "Orders",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">
            {row.original.orderCount}
          </span>
        ),
      },
      {
        accessorKey: "unitsSold",
        header: "Items Sold",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">
            {row.original.unitsSold}
          </span>
        ),
      },
      {
        accessorKey: "revenueCents",
        header: "Sales",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {formatMoney(row.original.revenueCents)}
          </span>
        ),
      },
    ],
    [],
  );

  const productColumns = useMemo<DataTableColumnDef<ProductPerformanceRow>[]>(
    () => [
      {
        accessorKey: "productSku",
        header: "SKU",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.productSku}
          </span>
        ),
      },
      {
        accessorKey: "productName",
        header: "Product",
        cell: ({ row }) => (
          <span className="font-medium text-foreground">
            {row.original.productName}
          </span>
        ),
      },
      {
        accessorKey: "unitsSold",
        header: "Items Sold",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">
            {row.original.unitsSold}
          </span>
        ),
      },
      {
        accessorKey: "orderCount",
        header: "Orders",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">
            {row.original.orderCount}
          </span>
        ),
      },
      {
        accessorKey: "revenueCents",
        header: "Sales",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {formatMoney(row.original.revenueCents)}
          </span>
        ),
      },
      {
        accessorKey: "revenueSharePercent",
        header: "Sales Share",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {row.original.revenueSharePercent.toFixed(1)}%
          </span>
        ),
      },
    ],
    [],
  );

  const inventoryColumns = useMemo<DataTableColumnDef<InventoryValuationRow>[]>(
    () => [
      {
        accessorKey: "sku",
        header: "SKU",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.sku}
          </span>
        ),
      },
      {
        accessorKey: "name",
        header: "Product",
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-foreground">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.categoryName}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "priceCents",
        header: "Price",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">
            {formatMoney(row.original.priceCents)}
          </span>
        ),
      },
      {
        accessorKey: "stockQuantity",
        header: "Stock / Min",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">
            <strong className="font-semibold">
              {row.original.stockQuantity}
            </strong>{" "}
            <span className="text-muted-foreground">
              / {row.original.lowStockThreshold}
            </span>
          </span>
        ),
      },
      {
        accessorKey: "valuationCents",
        header: "Stock Value",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {formatMoney(row.original.valuationCents)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        meta: { align: "center" },
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
    ],
    [],
  );

  function handleExportCsv() {
    const today = getTodayBusinessDate();

    if (activeTab === "sales" && salesQuery.data) {
      const csv = toCsvString(
        ["Business Date", "Completed Orders", "Units Sold", "Revenue (PHP)"],
        salesQuery.data.dailyRows.map((row) => [
          row.date,
          row.orderCount,
          row.unitsSold,
          fromMinorUnits(row.revenueCents).toFixed(2),
        ]),
      );
      triggerCsvDownload(`lovecee-sales-report-${today}.csv`, csv);
      toast.success("Exported Sales Report CSV");
      return;
    }

    if (activeTab === "products" && productQuery.data) {
      const csv = toCsvString(
        ["SKU", "Product", "Units Sold", "Orders", "Revenue (PHP)", "Share (%)"],
        productQuery.data.rows.map((row) => [
          row.productSku,
          row.productName,
          row.unitsSold,
          row.orderCount,
          fromMinorUnits(row.revenueCents).toFixed(2),
          row.revenueSharePercent.toFixed(1),
        ]),
      );
      triggerCsvDownload(`lovecee-product-performance-${today}.csv`, csv);
      toast.success("Exported Product Performance CSV");
      return;
    }

    if (activeTab === "inventory" && inventoryQuery.data) {
      const csv = toCsvString(
        [
          "SKU",
          "Product",
          "Category",
          "Unit Price (PHP)",
          "Stock Quantity",
          "Low-Stock Threshold",
          "Valuation (PHP)",
          "Status",
        ],
        inventoryQuery.data.rows.map((row) => [
          row.sku,
          row.name,
          row.categoryName,
          fromMinorUnits(row.priceCents).toFixed(2),
          row.stockQuantity,
          row.lowStockThreshold,
          fromMinorUnits(row.valuationCents).toFixed(2),
          row.status,
        ]),
      );
      triggerCsvDownload(`lovecee-inventory-valuation-${today}.csv`, csv);
      toast.success("Exported Inventory Valuation CSV");
    }
  }

  return (
    <div className="space-y-6">
      <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-6">
        <PageHeader
          title="Reports"
          description="View sales summaries, top products, and current stock value."
          actions={
            <div className="no-print flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleExportCsv}
                className="h-10 gap-2 bg-card"
              >
                <Download className="size-4" aria-hidden="true" />
                Export CSV
              </Button>
            </div>
          }
        />

        {/* Tabs + Date Range */}
        <div className="no-print flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="inline-flex rounded-lg border border-border bg-card p-1"
            role="tablist"
            aria-label="Report type"
          >
            {REPORT_TABS.map((tab) => {
              const active = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.value)}
                  className={cn(
                    "min-h-10 rounded-md px-3.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-secondary",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab !== "inventory" ? (
            <DateRangeFilter value={dateRange} onChange={setDateRange} />
          ) : null}
        </div>
      </AnimatedContent>

      {/* Sales Report Tab */}
      {activeTab === "sales" ? (
        <AnimatedContent
          key="sales"
          {...PAGE_ENTRANCE_PROPS}
          delay={0.08}
          className="space-y-6"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label="Total Sales"
              value={
                <NumberTicker
                  value={salesQuery.data?.summary.totalRevenueCents ?? 0}
                  formatter={formatMoney}
                />
              }
              hint={`${salesQuery.data?.summary.completedOrders ?? 0} completed orders`}
              icon={<Banknote className="size-4 text-primary" />}
              isLoading={salesQuery.isLoading}
            />
            <StatCard
              label="Total Expenses"
              value={
                <NumberTicker
                  value={salesQuery.data?.summary.totalExpensesCents ?? 0}
                  formatter={formatMoney}
                />
              }
              hint="Bakery costs in period"
              icon={<Receipt className="size-4" />}
              isLoading={salesQuery.isLoading}
            />
            <StatCard
              label="Net Profit"
              value={
                <NumberTicker
                  value={salesQuery.data?.summary.netProfitCents ?? 0}
                  formatter={formatSignedMoney}
                />
              }
              hint={`${(salesQuery.data?.summary.profitMarginPercent ?? 0).toFixed(1)}% profit margin`}
              icon={<Wallet className="size-4 text-status-healthy" />}
              isLoading={salesQuery.isLoading}
            />
            <StatCard
              label="Average Order"
              value={
                <NumberTicker
                  value={salesQuery.data?.summary.averageOrderValueCents ?? 0}
                  formatter={formatMoney}
                />
              }
              hint={`${salesQuery.data?.summary.totalUnitsSold ?? 0} items sold`}
              icon={<TrendingUp className="size-4" />}
              isLoading={salesQuery.isLoading}
            />
            <StatCard
              label="Total Discounts"
              value={
                <NumberTicker
                  value={salesQuery.data?.summary.totalDiscountCents ?? 0}
                  formatter={formatMoney}
                />
              }
              hint="Discounts given"
              icon={<Tag className="size-4" />}
              isLoading={salesQuery.isLoading}
            />
            <StatCard
              label="Voided Orders"
              value={
                <NumberTicker
                  value={salesQuery.data?.summary.voidedOrders ?? 0}
                />
              }
              hint="Not included in sales"
              icon={<Ban className="size-4" />}
              isLoading={salesQuery.isLoading}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="mb-4 font-heading text-base font-semibold text-foreground">
                Daily Sales
              </h2>
              {salesQuery.isLoading || !salesQuery.data ? (
                <ChartSkeleton />
              ) : (
                <RevenueTrendChart
                  data={[...salesQuery.data.dailyRows].reverse()}
                />
              )}
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="mb-4 font-heading text-base font-semibold text-foreground">
                Payment Method
              </h2>
              {salesQuery.isLoading || !salesQuery.data ? (
                <RankedListSkeleton rows={3} showRank={false} />
              ) : (
                <ul className="space-y-3">
                  {salesQuery.data.paymentBreakdown.map((item) => (
                    <li
                      key={item.method}
                      className="flex items-center justify-between rounded-lg border border-border/70 bg-background/60 px-3.5 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium capitalize text-foreground">
                          {item.method === "gcash" ? "GCash" : item.method}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground tabular-nums">
                          {item.orderCount}{" "}
                          {item.orderCount === 1 ? "order" : "orders"}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                        <NumberTicker
                          value={item.revenueCents}
                          formatter={formatMoney}
                        />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <DataTable
            columns={salesColumns}
            data={salesQuery.data?.dailyRows ?? EMPTY_SALES_ROWS}
            isLoading={salesQuery.isLoading}
            errorMessage={
              salesQuery.error instanceof Error
                ? salesQuery.error.message
                : null
            }
            onRetry={() => salesQuery.refetch()}
            emptyTitle="No sales data in this period"
            emptyDescription="No sales recorded for these dates. Try choosing a wider date range."
          />
        </AnimatedContent>
      ) : null}

      {/* Product Performance Tab */}
      {activeTab === "products" ? (
        <AnimatedContent
          key="products"
          {...PAGE_ENTRANCE_PROPS}
          delay={0.04}
          className="space-y-6"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Product Sales"
              value={
                <NumberTicker
                  value={productQuery.data?.totalRevenueCents ?? 0}
                  formatter={formatMoney}
                />
              }
              hint="From completed orders"
              icon={<Banknote className="size-4 text-primary" />}
              isLoading={productQuery.isLoading}
            />
            <StatCard
              label="Items Sold"
              value={
                <NumberTicker value={productQuery.data?.totalUnitsSold ?? 0} />
              }
              hint="All products combined"
              icon={<ShoppingBag className="size-4" />}
              isLoading={productQuery.isLoading}
            />
            <StatCard
              label="Products Sold"
              value={
                <NumberTicker value={productQuery.data?.rows.length ?? 0} />
              }
              hint="Products with at least 1 order"
              icon={<PackageCheck className="size-4" />}
              isLoading={productQuery.isLoading}
            />
          </div>

          {productQuery.isLoading ? (
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="mb-4 font-heading text-base font-semibold text-foreground">
                Top Products by Sales
              </h2>
              <ChartSkeleton />
            </div>
          ) : productQuery.data && productQuery.data.rows.length > 0 ? (
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="mb-4 font-heading text-base font-semibold text-foreground">
                Top Products by Sales
              </h2>
              <TopProductsChart data={productQuery.data.rows} />
            </div>
          ) : null}

          <DataTable
            columns={productColumns}
            data={productQuery.data?.rows ?? EMPTY_PRODUCT_ROWS}
            isLoading={productQuery.isLoading}
            errorMessage={
              productQuery.error instanceof Error
                ? productQuery.error.message
                : null
            }
            onRetry={() => productQuery.refetch()}
            emptyTitle="No product sales recorded"
            emptyDescription="Top-selling products will show here once orders are completed."
          />
        </AnimatedContent>
      ) : null}

      {/* Inventory Valuation Tab */}
      {activeTab === "inventory" ? (
        <AnimatedContent
          key="inventory"
          {...PAGE_ENTRANCE_PROPS}
          delay={0.04}
          className="space-y-6"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Stock Value"
              value={
                <NumberTicker
                  value={inventoryQuery.data?.summary.totalValuationCents ?? 0}
                  formatter={formatMoney}
                />
              }
              hint={`${inventoryQuery.data?.summary.totalUnits ?? 0} total items on hand`}
              icon={<Wallet className="size-4" />}
              isLoading={inventoryQuery.isLoading}
            />
            <StatCard
              label="Active Products"
              value={
                <NumberTicker
                  value={inventoryQuery.data?.summary.activeSkuCount ?? 0}
                />
              }
              hint="Currently on the menu"
              icon={<Boxes className="size-4" />}
              isLoading={inventoryQuery.isLoading}
            />
            <StatCard
              label="Low-Stock Items"
              value={
                <NumberTicker
                  value={inventoryQuery.data?.summary.lowStockCount ?? 0}
                />
              }
              hint="Running low on stock"
              icon={<AlertTriangle className="size-4" />}
              isLoading={inventoryQuery.isLoading}
            />
            <StatCard
              label="Out of Stock"
              value={
                <NumberTicker
                  value={inventoryQuery.data?.summary.outOfStockCount ?? 0}
                />
              }
              hint="Needs restock"
              icon={<PackageX className="size-4" />}
              isLoading={inventoryQuery.isLoading}
            />
          </div>

          {inventoryQuery.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <StatCardSkeleton key={idx} />
              ))}
            </div>
          ) : inventoryQuery.data &&
            inventoryQuery.data.byCategory.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {inventoryQuery.data.byCategory.map((cat) => (
                <div
                  key={cat.categoryName}
                  className="rounded-xl border border-border bg-card px-4 py-3"
                >
                  <p className="text-xs font-medium text-muted-foreground">
                    {cat.categoryName}
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold text-foreground tabular-nums">
                    {formatMoney(cat.valuationCents)}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground tabular-nums">
                    {cat.skuCount} SKUs · {cat.totalUnits} units
                  </p>
                </div>
              ))}
            </div>
          ) : null}

          <DataTable
            columns={inventoryColumns}
            data={inventoryQuery.data?.rows ?? EMPTY_INVENTORY_ROWS}
            isLoading={inventoryQuery.isLoading}
            errorMessage={
              inventoryQuery.error instanceof Error
                ? inventoryQuery.error.message
                : null
            }
            onRetry={() => inventoryQuery.refetch()}
            emptyTitle="No active inventory items"
            emptyDescription="Add products in Inventory to see stock value here."
          />
        </AnimatedContent>
      ) : null}
    </div>
  );
}
