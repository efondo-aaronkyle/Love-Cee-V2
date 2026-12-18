"use client";

import type { ProductItem } from "@/features/inventory/types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: ProductItem;
  quantityInCart: number;
  onSelect: (product: ProductItem) => void;
}

export function ProductCard({
  product,
  quantityInCart,
  onSelect,
}: ProductCardProps) {
  const isOutOfStock = product.stockQuantity <= 0;
  const isLowStock =
    !isOutOfStock && product.stockQuantity <= product.lowStockThreshold;
  const isAtMaxInCart = !isOutOfStock && quantityInCart >= product.stockQuantity;

  return (
    <button
      type="button"
      disabled={isOutOfStock}
      onClick={() => onSelect(product)}
      className={cn(
        "group relative flex min-h-[120px] w-full flex-col justify-between rounded-xl border p-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isOutOfStock
          ? "cursor-not-allowed border-border/70 bg-secondary/50 opacity-60"
          : quantityInCart > 0
            ? "border-primary bg-card ring-1 ring-primary/30 hover:bg-popover"
            : "border-border bg-card hover:border-accent hover:bg-popover active:translate-y-px",
      )}
    >
      {quantityInCart > 0 ? (
        <span
          aria-label={`${quantityInCart} in cart`}
          className="absolute top-3 right-3 inline-flex min-w-6 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 font-mono text-xs font-semibold text-primary-foreground tabular-nums"
        >
          {quantityInCart}
        </span>
      ) : null}

      <div className="space-y-1 pr-8">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {product.categoryName}
        </p>
        <p className="line-clamp-2 font-heading text-base leading-snug font-semibold text-foreground">
          {product.name}
        </p>
        <p className="font-mono text-[11px] text-muted-foreground">
          {product.sku}
        </p>
      </div>

      <div className="mt-2 flex items-end justify-between gap-2 pt-1.5">
        <span className="font-mono text-base font-semibold text-foreground tabular-nums">
          {formatMoney(product.priceCents)}
        </span>

        <span
          className={cn(
            "font-mono text-xs font-medium tabular-nums",
            isOutOfStock
              ? "text-status-out"
              : isLowStock || isAtMaxInCart
                ? "text-status-low"
                : "text-status-healthy",
          )}
        >
          {isOutOfStock
            ? "Out of stock"
            : isAtMaxInCart
              ? `Max (${product.stockQuantity})`
              : `${product.stockQuantity} left`}
        </span>
      </div>
    </button>
  );
}
