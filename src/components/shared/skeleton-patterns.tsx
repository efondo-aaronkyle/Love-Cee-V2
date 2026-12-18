import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const CHART_BAR_HEIGHTS = [
  "h-20",
  "h-32",
  "h-24",
  "h-44",
  "h-36",
  "h-48",
  "h-28",
  "h-40",
] as const;

/**
 * Matches reUI `c-skeleton-6` (dashboard stats card) and `StatCard` geometry.
 */
export function StatCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading metric"
      className={cn(
        "flex flex-col justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3.5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="size-4 rounded-sm" />
      </div>
      <div className="space-y-1.5">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-3 w-36" />
      </div>
    </div>
  );
}

/**
 * Structured chart placeholder preserving exact `h-64` height (zero CLS).
 */
export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading chart"
      className={cn("flex h-64 w-full flex-col justify-between pt-2", className)}
    >
      <div className="flex flex-1 items-end gap-3 border-b border-border/70 px-2 pb-3">
        {CHART_BAR_HEIGHTS.map((heightClass, index) => (
          <div key={index} className="flex flex-1 items-end justify-center">
            <Skeleton className={cn("w-full max-w-10 rounded-t-md", heightClass)} />
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2 px-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-3 w-10" />
        ))}
      </div>
    </div>
  );
}

/**
 * Matches reUI `c-skeleton-7` (list with leading circle + 2 lines + trailing value).
 */
export function RankedListSkeleton({
  rows = 5,
  showRank = true,
  className,
}: {
  rows?: number;
  showRank?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading list"
      className={cn("space-y-3", className)}
    >
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex items-center justify-between gap-3 border-b border-border/60 pb-2.5 last:border-b-0 last:pb-0"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {showRank ? (
              <Skeleton className="size-6 shrink-0 rounded-full" />
            ) : null}
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="h-4 w-16 shrink-0" />
        </div>
      ))}
    </div>
  );
}

/**
 * Matches Love Cee's POS `ProductCard` geometry (`min-h-[136px]`) for zero CLS.
 */
export function ProductCardSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading product"
      className="flex min-h-[136px] flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4"
    >
      <div className="space-y-2">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className="flex items-end justify-between gap-2 pt-1">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-3.5 w-14" />
      </div>
    </div>
  );
}

/**
 * Structured two-column skeleton matching `RolesView` (role list + permission matrix).
 */
export function RolesMatrixSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading roles and permissions"
      className="grid items-start gap-6 lg:grid-cols-[280px_1fr]"
    >
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="border-b border-border bg-secondary/45 px-4 py-3">
          <Skeleton className="h-3.5 w-28" />
        </div>
        <div className="divide-y divide-border/70">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-2 px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3.5 w-14" />
              </div>
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-5 rounded-xl border border-border bg-card p-5">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="space-y-2">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-3.5 w-64" />
          </div>
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
        </div>

        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, groupIdx) => (
            <div
              key={groupIdx}
              className="space-y-3 rounded-lg border border-border/70 p-4"
            >
              <Skeleton className="h-4 w-36" />
              <div className="grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((__, permIdx) => (
                  <div
                    key={permIdx}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-28" />
                      <Skeleton className="h-3 w-36" />
                    </div>
                    <Skeleton className="h-5 w-9 rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
