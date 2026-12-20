"use client";

import { useId } from "react";
import { BarChart3 } from "lucide-react";
import { Bar, BarChart, XAxis, YAxis } from "recharts";
import { IconStack } from "@/components/reui/icon-stack";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import type { ProductPerformanceRow } from "@/features/orders/types";
import { formatMoney, fromMinorUnits } from "@/lib/money";

interface TopProductsChartProps {
  data: readonly ProductPerformanceRow[];
}

const topProductsChartConfig = {
  revenueMajor: {
    label: "Sales",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

/**
 * Gradient bar chart modeled on reUI c-chart-7 in Love Cee's Brand Crimson palette.
 */
export function TopProductsChart({ data }: TopProductsChartProps) {
  const uid = useId().replace(/:/g, "");
  const gradientId = `lc-product-bar-gradient-${uid}`;

  if (data.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2.5 text-center">
        <IconStack aria-hidden="true" className="h-16 w-14">
          <BarChart3 className="size-3.5" />
        </IconStack>
        <p className="text-sm text-muted-foreground">
          No product sales recorded in this date range.
        </p>
      </div>
    );
  }

  const chartData = data.slice(0, 8).map((row) => ({
    ...row,
    revenueMajor: fromMinorUnits(row.revenueCents),
  }));

  return (
    <ChartContainer
      config={topProductsChartConfig}
      className="h-64 w-full aspect-auto"
    >
      <BarChart
        accessibilityLayer
        data={chartData}
        margin={{ top: 18, right: 12, bottom: 4, left: 4 }}
        barCategoryGap="22%"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--color-revenueMajor)"
              stopOpacity={0.85}
            />
            <stop
              offset="55%"
              stopColor="var(--color-revenueMajor)"
              stopOpacity={0.48}
            />
            <stop
              offset="100%"
              stopColor="var(--color-revenueMajor)"
              stopOpacity={0.18}
            />
          </linearGradient>
        </defs>

        <XAxis
          dataKey="productName"
          tickLine={false}
          axisLine={false}
          tickMargin={10}
          interval={0}
          tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          tickFormatter={(val: string) =>
            val.length > 14 ? `${val.slice(0, 13)}…` : val
          }
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={70}
          tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
          tickFormatter={(value: number) => `₱${value.toLocaleString("en-PH")}`}
        />

        <ChartTooltip
          cursor={{ fill: "var(--secondary)", opacity: 0.5, radius: 8 }}
          content={({ active, payload }) => {
            if (!active || !payload || payload.length === 0) return null;
            const item = payload[0]?.payload as
              | (ProductPerformanceRow & { revenueMajor: number })
              | undefined;
            if (!item) return null;

            return (
              <div className="min-w-44 rounded-lg border border-border bg-popover px-3 py-2.5 text-xs shadow-md">
                <div className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-primary"
                  />
                  <p className="font-medium text-foreground">
                    {item.productName}
                  </p>
                </div>
                <p className="mt-1.5 font-mono text-sm font-bold text-primary tabular-nums">
                  {formatMoney(item.revenueCents)}
                </p>
                <p className="mt-0.5 text-muted-foreground tabular-nums">
                  {item.unitsSold} {item.unitsSold === 1 ? "item" : "items"} ·{" "}
                  {item.revenueSharePercent.toFixed(1)}% of sales
                </p>
              </div>
            );
          }}
        />

        <Bar
          dataKey="revenueMajor"
          fill={`url(#${gradientId})`}
          radius={[8, 8, 8, 8]}
          maxBarSize={52}
          isAnimationActive
          animationDuration={800}
          animationEasing="ease-out"
        />
      </BarChart>
    </ChartContainer>
  );
}
