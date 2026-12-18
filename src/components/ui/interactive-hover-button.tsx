import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InteractiveHoverButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: ReactNode;
  hoverContent?: ReactNode;
}

export function InteractiveHoverButton({
  children,
  icon,
  hoverContent,
  className,
  disabled,
  ...props
}: InteractiveHoverButtonProps) {
  return (
    <button
      disabled={disabled}
      className={cn(
        "group relative inline-flex w-auto cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-transparent bg-primary px-6 py-2.5 text-center text-sm font-semibold text-primary-foreground transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-px disabled:pointer-events-none disabled:opacity-60",
        className,
      )}
      {...props}
    >
      {/* Expanding Magic UI hover fill */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-6 z-0 size-2 -translate-y-1/2 scale-0 rounded-full bg-primary-hover transition-transform duration-300 ease-out group-hover:scale-[120] motion-reduce:hidden"
      />

      {/* Default content (slides out on hover) */}
      <span className="relative z-10 flex items-center justify-center gap-2 transition-all duration-300 group-hover:translate-x-12 group-hover:opacity-0">
        {icon ? (
          <span className="inline-flex shrink-0 items-center" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <span>{children}</span>
      </span>

      {/* Hover reveal content (glides in with ArrowRight) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 flex translate-x-12 items-center justify-center gap-2 text-primary-foreground opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100"
      >
        <span>{hoverContent ?? children}</span>
        <ArrowRight className="size-4 shrink-0" />
      </span>
    </button>
  );
}
