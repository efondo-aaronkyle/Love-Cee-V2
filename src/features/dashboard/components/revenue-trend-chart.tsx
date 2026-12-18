"use client";

import { useId } from "react";
import { TrendingUp } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { IconStack } from "@/components/reui/icon-stack";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import type { DailySalesPoint } from "@/features/orders/types";
import { formatMoney, fromMinorUnits } from "@/lib/money";

interface RevenueTrendChartProps {
  data: readonly DailySalesPoint[];
}

const revenueChartConfig = {
  revenueMajor: {
    label: "Revenue",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

export function RevenueTrendChart({ data }: RevenueTrendChartProps) {
  const uid = useId().replace(/:/g, "");
  const fillId = `lc-area-fill-${uid}`;
  const dotGlowId = `lc-dot-glow-${uid}`;
  const lineGlowId = `lc-line-glow-${uid}`;

  if (data.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2.5 text-center">
        <IconStack aria-hidden="true" className="h-16 w-14">
          <TrendingUp className="size-3.5" />
        </IconStack>
        <p className="text-sm text-muted-foreground">
          No completed sales recorded in this date range.
        </p>
      </div>
    );
  }

  const chartData = data.map((point) => ({
    ...point,
    shortDate: point.date.slice(5), // MM-DD
    revenueMajor: fromMinorUnits(point.revenueCents),
  }));

  return (
    <ChartContainer
      config={revenueChartConfig}
      className="h-64 w-full aspect-auto"
    >
      <AreaChart
        accessibilityLayer
        data={chartData}
        margin={{ top: 18, right: 12, bottom: 0, left: 4 }}
      >
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="var(--color-revenueMajor)"
              stopOpacity={0.34}
            />
            <stop
              offset="95%"
              stopColor="var(--color-revenueMajor)"
              stopOpacity={0.02}
            />
          </linearGradient>
          <filter
            id={dotGlowId}
            x="-50%"
            y="-50%"
            width="200%"
            height="200%"
          >
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
          <filter
            id={lineGlowId}
            x="-10%"
            y="-20%"
            width="120%"
            height="140%"
          >
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        <CartesianGrid
          vertical={false}
          strokeDasharray="3 3"
          stroke="var(--border)"
        />
        <XAxis
          dataKey="shortDate"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={70}
          tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
          tickFormatter={(value: number) =>
            `₱${value.toLocaleString("en-PH")}`
          }
        />

        <ChartTooltip
          cursor={{
            stroke: "var(--accent)",
            strokeWidth: 1,
            strokeDasharray: "4 4",
          }}
          content={({ active, payload }) => {
            if (!active || !payload || payload.length === 0) return null;
            const point = payload[0]?.payload as
              | (DailySalesPoint & { shortDate: string; revenueMajor: number })
              | undefined;
            if (!point) return null;

            return (
              <div className="min-w-40 rounded-lg border border-border bg-popover px-3 py-2.5 text-xs shadow-md">
                <div className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-primary"
                  />
                  <p className="font-mono font-semibold text-foreground">
                    {point.date}
                  </p>
                </div>
                <p className="mt-1.5 font-mono text-sm font-bold text-primary tabular-nums">
                  {formatMoney(point.revenueCents)}
                </p>
                <p className="mt-0.5 text-muted-foreground tabular-nums">
                  {point.orderCount}{" "}
                  {point.orderCount === 1 ? "order" : "orders"} ·{" "}
                  {point.unitsSold} {point.unitsSold === 1 ? "unit" : "units"}
                </p>
              </div>
            );
          }}
        />

        <Area
          dataKey="revenueMajor"
          type="natural"
          fill={`url(#${fillId})`}
          stroke="var(--color-revenueMajor)"
          strokeWidth={2.25}
          filter={`url(#${lineGlowId})`}
          isAnimationActive
          animationDuration={850}
          animationEasing="ease-out"
          dot={{
            r: 4,
            fill: "var(--color-revenueMajor)",
            strokeWidth: 2,
            stroke: "var(--card)",
            filter: `url(#${dotGlowId})`,
          }}
          activeDot={{
            r: 6,
            fill: "var(--color-revenueMajor)",
            strokeWidth: 3,
            stroke: "var(--card)",
          }}
        />
      </AreaChart>
    </ChartContainer>
  );
}
