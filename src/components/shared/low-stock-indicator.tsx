"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, CheckCircle2, Package } from "lucide-react";
import type { LowStockAlertSummary } from "@/features/auth/types";
import { queryKeys } from "@/lib/query-keys";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";

interface LowStockIndicatorProps {
  enabled: boolean;
}

async function fetchLowStockSummary(): Promise<LowStockAlertSummary> {
  const response = await fetch("/api/inventory/low-stock", {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Failed to load stock alerts");
  }

  const json = (await response.json()) as {
    ok: boolean;
    data: LowStockAlertSummary;
  };
  return json.data;
}

export function LowStockIndicator({ enabled }: LowStockIndicatorProps) {
  const { data, isLoading, isError } = useQuery({
    queryKey: queryKeys.lowStock.all,
    queryFn: fetchLowStockSummary,
    enabled,
    refetchInterval: 60_000,
  });

  if (!enabled) {
    return null;
  }

  const totalAlerts = data?.totalAlerts ?? 0;
  const hasOutOfStock = (data?.outOfStockCount ?? 0) > 0;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            className="relative h-11 gap-2 border-border bg-card px-3 text-foreground hover:bg-secondary"
            aria-label={
              totalAlerts > 0
                ? `${totalAlerts} low stock alerts`
                : "Inventory stock healthy"
            }
          />
        }
      >
        <AlertTriangle
          className={
            hasOutOfStock
              ? "size-4 text-status-out"
              : totalAlerts > 0
                ? "size-4 text-status-low"
                : "size-4 text-muted-foreground"
          }
          aria-hidden="true"
        />
        <span className="hidden text-sm font-medium sm:inline">Stock Alerts</span>
        <span
          className={
            hasOutOfStock
              ? "inline-flex min-w-5 items-center justify-center rounded-full bg-status-out px-1.5 py-0.5 font-mono text-xs font-semibold text-white tabular-nums"
              : totalAlerts > 0
                ? "inline-flex min-w-5 items-center justify-center rounded-full bg-status-low px-1.5 py-0.5 font-mono text-xs font-semibold text-white tabular-nums"
                : "inline-flex min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 py-0.5 font-mono text-xs font-medium text-muted-foreground tabular-nums"
          }
        >
          {isLoading ? "…" : totalAlerts}
        </span>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0">
        <PopoverHeader className="p-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <PopoverTitle className="font-heading text-base font-semibold">
              Low-Stock Monitor
            </PopoverTitle>
            {totalAlerts > 0 ? (
              <Badge
                className={
                  hasOutOfStock
                    ? "bg-status-out text-white"
                    : "bg-accent text-accent-foreground"
                }
              >
                {totalAlerts} {totalAlerts === 1 ? "item" : "items"}
              </Badge>
            ) : null}
          </div>
          <PopoverDescription className="text-xs">
            Active items at or below their restock threshold.
          </PopoverDescription>
        </PopoverHeader>

        <Separator />

        <div className="max-h-72 overflow-y-auto p-2">
          {isError ? (
            <p className="p-3 text-center text-xs text-muted-foreground">
              Unable to check stock levels right now.
            </p>
          ) : isLoading ? (
            <p className="p-3 text-center text-xs text-muted-foreground">
              Checking bakery stock…
            </p>
          ) : totalAlerts === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <CheckCircle2
                className="size-6 text-status-healthy"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-foreground">
                All items stocked
              </p>
              <p className="text-xs text-muted-foreground">
                Every active menu item is above threshold.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {data?.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-md px-2.5 py-2 transition-colors hover:bg-secondary/70"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.name}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {item.sku} · {item.categoryName}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={
                        item.status === "out_of_stock"
                          ? "font-mono text-xs font-semibold text-status-out tabular-nums"
                          : "font-mono text-xs font-semibold text-status-low tabular-nums"
                      }
                    >
                      {item.stockQuantity} / {item.lowStockThreshold}
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      {item.status === "out_of_stock" ? "Out of stock" : "Low"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Separator />

        <div className="p-2">
          <Link
            href="/inventory"
            className="flex h-9 w-full items-center justify-between rounded-md px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
          >
            <span className="flex items-center gap-2">
              <Package className="size-3.5 text-primary" aria-hidden="true" />
              Manage Inventory
            </span>
            <ArrowRight className="size-3.5 text-muted-foreground" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
