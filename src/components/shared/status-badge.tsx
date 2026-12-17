import { cn } from "@/lib/utils";

export type OperationalStatus =
  | "healthy"
  | "low_stock"
  | "out_of_stock"
  | "archived"
  | "completed"
  | "voided"
  | "active"
  | "inactive";

const STATUS_STYLES: Record<
  OperationalStatus,
  { label: string; className: string }
> = {
  healthy: {
    label: "In Stock",
    className: "border-status-healthy/25 bg-status-healthy/10 text-status-healthy",
  },
  low_stock: {
    label: "Low Stock",
    className: "border-status-low/30 bg-status-low/12 text-status-low",
  },
  out_of_stock: {
    label: "Out of Stock",
    className: "border-status-out/30 bg-status-out/10 text-status-out",
  },
  archived: {
    label: "Archived",
    className: "border-border bg-secondary text-muted-foreground",
  },
  completed: {
    label: "Completed",
    className: "border-status-healthy/25 bg-status-healthy/10 text-status-healthy",
  },
  voided: {
    label: "Voided",
    className: "border-status-out/30 bg-status-out/10 text-status-out",
  },
  active: {
    label: "Active",
    className: "border-status-healthy/25 bg-status-healthy/10 text-status-healthy",
  },
  inactive: {
    label: "Inactive",
    className: "border-border bg-secondary text-muted-foreground",
  },
};

interface StatusBadgeProps {
  status: OperationalStatus;
  label?: string;
  className?: string;
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const config = STATUS_STYLES[status];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        config.className,
        className,
      )}
    >
      {label ?? config.label}
    </span>
  );
}
