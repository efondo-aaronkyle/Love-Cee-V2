import { cn } from "@/lib/utils";

const SKU_CODES = [
  { code: "LC", meaning: "Love Cee" },
  { code: "CK", meaning: "Cookie" },
  { code: "CC", meaning: "Cheesecake" },
  { code: "PD", meaning: "Pudding" },
] as const;

interface SkuFormatHintProps {
  className?: string;
}

export function SkuFormatHint({ className }: SkuFormatHintProps) {
  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground",
        className,
      )}
    >
      <span className="font-medium text-foreground/80">SKU guide:</span>
      {SKU_CODES.map((entry, index) => (
        <span key={entry.code} className="inline-flex items-center gap-1">
          <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[11px] font-semibold text-foreground">
            {entry.code}
          </code>
          <span>{entry.meaning}</span>
          {index < SKU_CODES.length - 1 ? (
            <span aria-hidden="true" className="ml-1.5 text-border">
              ·
            </span>
          ) : null}
        </span>
      ))}
    </p>
  );
}
