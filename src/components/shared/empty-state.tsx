import type { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { IconStack } from "@/components/reui/icon-stack";
import { cn } from "@/lib/utils";

const SIZE_CLASSES = {
  sm: "h-16 w-14",
  default: "h-20 w-18",
  lg: "h-28 w-24",
} as const;

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  size?: keyof typeof SIZE_CLASSES;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  size = "default",
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center",
        className,
      )}
    >
      <IconStack aria-hidden="true" className={SIZE_CLASSES[size]}>
        {icon ?? (
          <Inbox
            className={
              size === "sm" ? "size-3.5" : size === "lg" ? "size-6" : "size-4"
            }
          />
        )}
      </IconStack>
      <div className="max-w-sm space-y-1">
        <p className="font-heading text-base font-medium text-foreground">
          {title}
        </p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
