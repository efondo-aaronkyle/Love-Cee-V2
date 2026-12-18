"use client";

import { useState } from "react";
import {
  Banknote,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { IconStack } from "@/components/reui/icon-stack";
import { NumberTicker } from "@/components/magicui/number-ticker";
import {
  AnimatedContent,
  PAGE_ENTRANCE_PROPS,
} from "@/components/reactbits/animated-content";
import {
  DateRangeFilter,
  type DateRangeValue,
} from "@/components/shared/date-range-filter";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import {
  ChartSkeleton,
  RankedListSkeleton,
  StatCardSkeleton,
} from "@/components/shared/skeleton-patterns";
import { useDashboardSummary } from "@/features/dashboard/hooks/use-analytics";
import { getTodayBusinessDate, shiftBusinessDate } from "@/lib/date-range";
import { formatMoney } from "@/lib/money";
import {
  PERMISSIONS,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import { OrderHistorySection } from "./order-history-section";
import { RevenueTrendChart } from "./revenue-trend-chart";

interface DashboardViewProps {
  permissions: readonly PermissionKey[];
}

export function DashboardView({ permissions }: DashboardViewProps) {
  const [dateRange, setDateRange] = useState<DateRangeValue>(() => {
    const today = getTodayBusinessDate();
    return { from: shiftBusinessDate(today, -29), to: today };
  });

  const dashboardQuery = useDashboardSummary(dateRange);
  const canViewOrders = hasPermission(permissions, PERMISSIONS.ORDERS_VIEW);
  const data = dashboardQuery.data;

  return (
    <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-6">
      <PageHeader
        title="Sales Dashboard"
        description="Timezone-accurate revenue KPIs, best-selling cookies & treats, and order history."
        actions={
          <DateRangeFilter value={dateRange} onChange={setDateRange} />
        }
      />

      {dashboardQuery.isError ? (
        <ErrorState
          message={
            dashboardQuery.error instanceof Error
              ? dashboardQuery.error.message
              : "Unable to load sales KPIs."
          }
          onRetry={() => dashboardQuery.refetch()}
        />
      ) : (
        <>
          {/* KPI Strip */}
          <section
            aria-label="Key sales metrics"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {dashboardQuery.isLoading || !data ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <StatCardSkeleton key={idx} />
              ))
            ) : (
              <>
                <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3.5">
                  <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>Gross Sales Revenue</span>
                    <Banknote className="size-4 text-primary" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-heading text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                      <NumberTicker
                        value={data.kpis.totalRevenueCents}
                        formatter={(cents) => formatMoney(cents)}
                      />
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Completed counter orders
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3.5">
                  <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>Completed Orders</span>
                    <ReceiptText className="size-4 text-muted-foreground" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-heading text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                      <NumberTicker value={data.kpis.completedOrders} />
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {data.kpis.voidedOrders} voided in range
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3.5">
                  <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>Average Order Value</span>
                    <TrendingUp className="size-4 text-muted-foreground" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-heading text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                      <NumberTicker
                        value={data.kpis.averageOrderValueCents}
                        formatter={(cents) => formatMoney(cents)}
                      />
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Per completed receipt
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3.5">
                  <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>Units Sold</span>
                    <ShoppingBag className="size-4 text-muted-foreground" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-heading text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                      <NumberTicker value={data.kpis.totalUnitsSold} />
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Cookies, cheesecakes &amp; puddings
                    </p>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Chart & Top Sellers */}
          <section className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="mb-4 flex items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-heading text-base font-semibold text-foreground">
                    Daily Sales Trend
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Revenue grouped by business day (Asia/Manila)
                  </p>
                </div>
              </div>
              {dashboardQuery.isLoading || !data ? (
                <ChartSkeleton />
              ) : (
                <RevenueTrendChart data={data.dailyTrend} />
              )}
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <div className="mb-4">
                <h2 className="font-heading text-base font-semibold text-foreground">
                  Best-Selling Items
                </h2>
                <p className="text-xs text-muted-foreground">
                  Top 5 menu items by revenue
                </p>
              </div>

              {dashboardQuery.isLoading || !data ? (
                <RankedListSkeleton rows={5} />
              ) : data.topProducts.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2.5 py-8 text-center">
                  <IconStack aria-hidden="true" className="h-16 w-14">
                    <ShoppingBag className="size-3.5" />
                  </IconStack>
                  <p className="text-sm text-muted-foreground">
                    No item sales in this range yet.
                  </p>
                </div>
              ) : (
                <ol className="space-y-3">
                  {data.topProducts.map((item, index) => (
                    <li
                      key={item.productId}
                      className="flex items-center justify-between gap-3 border-b border-border/60 pb-2.5 last:border-b-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-xs font-semibold text-foreground tabular-nums">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {item.productName}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground tabular-nums">
                            {item.unitsSold} sold · {item.orderCount} orders
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-sm font-semibold text-foreground tabular-nums">
                        {formatMoney(item.revenueCents)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        </>
      )}

      {canViewOrders ? (
        <OrderHistorySection dateRange={dateRange} permissions={permissions} />
      ) : null}
    </AnimatedContent>
  );
}
