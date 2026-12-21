"use client";

import type { CategoryOption } from "@/features/inventory/types";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const FALLBACK_CATEGORY_CODES = [
  { code: "CK", meaning: "Cookies" },
  { code: "CC", meaning: "Cheesecakes" },
  { code: "PD", meaning: "Puddings" },
] as const;

const MAX_INLINE_CATEGORIES = 3;

interface SkuFormatHintProps {
  categories?: readonly CategoryOption[];
  className?: string;
}

export function SkuFormatHint({ categories, className }: SkuFormatHintProps) {
  const dynamicCodes =
    categories && categories.length > 0
      ? categories
          .filter((cat) => Boolean(cat.skuPrefix))
          .map((cat) => ({
            code: cat.skuPrefix as string,
            meaning: cat.name,
          }))
      : FALLBACK_CATEGORY_CODES;

  const visibleCodes = dynamicCodes.slice(0, MAX_INLINE_CATEGORIES);
  const overflowCount = Math.max(
    0,
    dynamicCodes.length - MAX_INLINE_CATEGORIES,
  );
  const inlineEntries = [
    { code: "LC", meaning: "Love Cee" },
    ...visibleCodes,
  ];
  const allEntries = [{ code: "LC", meaning: "Love Cee" }, ...dynamicCodes];
  const exampleCode = dynamicCodes[0]?.code ?? "CK";

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground",
        className,
      )}
    >
      <span className="font-medium text-foreground/80">SKU guide:</span>
      {inlineEntries.map((entry, index) => (
        <span
          key={`${entry.code}-${entry.meaning}`}
          className="inline-flex items-center gap-1"
        >
          <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[11px] font-semibold text-foreground">
            {entry.code}
          </code>
          <span>{entry.meaning}</span>
          {index < inlineEntries.length - 1 ? (
            <span aria-hidden="true" className="ml-1.5 text-border">
              ·
            </span>
          ) : null}
        </span>
      ))}

      {overflowCount > 0 ? (
        <Popover>
          <PopoverTrigger
            render={
              <button
                type="button"
                className="inline-flex items-center rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary"
              />
            }
          >
            +{overflowCount} more
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 p-0">
            <PopoverHeader className="p-3.5 pb-2.5">
              <div className="flex items-center justify-between gap-2">
                <PopoverTitle className="font-heading text-sm font-semibold">
                  SKU Code Guide
                </PopoverTitle>
                <Badge
                  variant="secondary"
                  className="font-mono text-[11px] tabular-nums"
                >
                  {allEntries.length} codes
                </Badge>
              </div>
              <PopoverDescription className="text-xs">
                Use format{" "}
                <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[11px] text-foreground">
                  LC-{exampleCode}-001
                </code>{" "}
                when adding products.
              </PopoverDescription>
            </PopoverHeader>

            <Separator />

            <ScrollArea className={allEntries.length > 8 ? "h-56" : undefined}>
              <div className="grid grid-cols-2 gap-1.5 p-2.5 pr-4">
                {allEntries.map((entry) => (
                  <div
                    key={`all-${entry.code}-${entry.meaning}`}
                    className="flex min-w-0 items-center gap-1.5 rounded-md bg-secondary/45 px-2 py-1.5 text-xs"
                  >
                    <code className="shrink-0 rounded bg-card px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                      {entry.code}
                    </code>
                    <span className="truncate text-foreground/85">
                      {entry.meaning}
                    </span>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
}
