"use client";

import { TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { IconStack } from "@/components/reui/icon-stack";
import type { DailySalesPoint } from "@/features/orders/types";
import { formatMoney, fromMinorUnits } from "@/lib/money";

interface RevenueTrendChartProps {
  data: readonly DailySalesPoint[];
}

export function RevenueTrendChart({ data }: RevenueTrendChartProps) {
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
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={chartData}
          margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
        >
          <defs>
            <linearGradient id="loveceeRevenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#9d1a1f" stopOpacity={0.24} />
              <stop offset="95%" stopColor="#caa272" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="#e3dac9"
            vertical={false}
          />
          <XAxis
            dataKey="shortDate"
            tick={{ fontSize: 12, fill: "#63524a" }}
            tickLine={false}
            axisLine={{ stroke: "#e3dac9" }}
          />
          <YAxis
            tick={{ fontSize: 12, fill: "#63524a" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => `₱${value.toLocaleString("en-PH")}`}
            width={72}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const point = payload[0]?.payload as
                | (DailySalesPoint & { shortDate: string })
                | undefined;
              if (!point) return null;

              return (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
                  <p className="font-mono font-semibold text-foreground">
                    {point.date}
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-primary tabular-nums">
                    {formatMoney(point.revenueCents)}
                  </p>
                  <p className="text-muted-foreground tabular-nums">
                    {point.orderCount}{" "}
                    {point.orderCount === 1 ? "order" : "orders"} ·{" "}
                    {point.unitsSold} units
                  </p>
                </div>
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="revenueMajor"
            stroke="#9d1a1f"
            strokeWidth={2.2}
            fill="url(#loveceeRevenueFill)"
            activeDot={{ r: 5, fill: "#9d1a1f", stroke: "#f4f0e5", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
