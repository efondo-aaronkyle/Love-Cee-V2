import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "warning" | "danger" | "positive";
  icon?: ReactNode;
  isLoading?: boolean;
  className?: string;
}

const VALUE_TONE_CLASSES: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "text-foreground",
  positive: "text-status-healthy",
  warning: "text-status-low",
  danger: "text-status-out",
};

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  icon,
  isLoading = false,
  className,
}: StatCardProps) {
  return (
    <div
      aria-busy={isLoading || undefined}
      className={cn(
        "flex flex-col justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3.5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
        {icon ? (
          <span className="text-muted-foreground" aria-hidden="true">
            {icon}
          </span>
        ) : null}
      </div>
      {isLoading ? (
        <div className="space-y-1.5 pt-0.5">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-3.5 w-32" />
        </div>
      ) : (
        <div className="space-y-0.5">
          <p
            className={cn(
              "font-heading text-2xl font-semibold tracking-tight tabular-nums",
              VALUE_TONE_CLASSES[tone],
            )}
          >
            {value}
          </p>
          {hint ? (
            <p className="text-xs text-muted-foreground">{hint}</p>
          ) : null}
        </div>
      )}
    </div>
  );
}
