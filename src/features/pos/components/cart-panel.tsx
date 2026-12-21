"use client";

import { Box, Minus, Pencil, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { IconStack } from "@/components/reui/icon-stack";
import type { ProductItem } from "@/features/inventory/types";
import { computeCartSummary } from "@/features/pos/schemas";
import {
  computeReservedStockByProductId,
  useCartStore,
  type CartBoxItem,
} from "@/features/pos/store/cart-store";
import { formatMoney, multiplyMinorUnits } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

interface CartPanelProps {
  products: readonly ProductItem[];
  onEditBox: (box: CartBoxItem) => void;
  onOpenCheckout: () => void;
}

export function CartPanel({
  products,
  onEditBox,
  onOpenCheckout,
}: CartPanelProps) {
  const items = useCartStore((state) => state.items);
  const boxes = useCartStore((state) => state.boxes);
  const discountCents = useCartStore((state) => state.discountCents);
  const incrementItem = useCartStore((state) => state.incrementItem);
  const decrementItem = useCartStore((state) => state.decrementItem);
  const removeItem = useCartStore((state) => state.removeItem);
  const incrementBox = useCartStore((state) => state.incrementBox);
  const decrementBox = useCartStore((state) => state.decrementBox);
  const removeBox = useCartStore((state) => state.removeBox);
  const clearCart = useCartStore((state) => state.clearCart);

  const reservedByProductId = computeReservedStockByProductId(items, boxes);
  const productById = new Map(products.map((p) => [p.id, p]));

  const summary = computeCartSummary(
    [
      ...items.map((item) => ({
        unitPriceCents: item.unitPriceCents,
        quantity: item.quantity,
      })),
      ...boxes.map((box) => ({
        unitPriceCents: box.unitPriceCents,
        quantity: box.quantity,
      })),
    ],
    discountCents,
    0,
  );

  const hasEntries = items.length > 0 || boxes.length > 0;

  function handleIncrementBox(box: CartBoxItem) {
    const result = incrementBox(box.cartBoxId, products);
    if (!result.updated && result.reason) {
      toast.warning(result.reason);
    }
  }

  return (
    <aside
      aria-label="Order summary"
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card lg:sticky lg:top-6 lg:max-h-[calc(100svh-7.5rem)]"
    >
      {/* Cart Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
        <div className="flex items-center gap-2">
          <ShoppingBag className="size-4 text-primary" aria-hidden="true" />
          <h2 className="font-heading text-base font-semibold text-foreground">
            Current Order
          </h2>
          {summary.itemCount > 0 ? (
            <span className="rounded-full bg-accent px-2 py-0.5 font-mono text-xs font-semibold text-accent-foreground tabular-nums">
              {summary.itemCount}
            </span>
          ) : null}
        </div>

        {hasEntries ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearCart}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
          >
            Clear
          </Button>
        ) : null}
      </div>

      {/* Cart Entries */}
      <ScrollArea className="max-h-[380px] min-h-0 flex-1 lg:max-h-none">
        <div className="py-3 pr-4 pl-4">
          {!hasEntries ? (
            <div className="flex flex-col items-center justify-center gap-2.5 py-10 text-center">
              <IconStack aria-hidden="true" className="h-20 w-18">
                <ShoppingBag className="size-4" />
              </IconStack>
              <div className="space-y-1">
                <p className="font-heading text-sm font-medium text-foreground">
                  Order is empty
                </p>
                <p className="max-w-52 text-xs text-muted-foreground">
                  Select an item from the menu or build a cookie box to start an
                  order.
                </p>
              </div>
            </div>
          ) : (
            <ul className="space-y-3">
              {/* Cookie Boxes */}
              {boxes.map((box) => {
                const lineTotal = multiplyMinorUnits(
                  box.unitPriceCents,
                  box.quantity,
                );
                const canAddAnotherBox = box.flavors.every((flavor) => {
                  const live = productById.get(flavor.productId);
                  if (!live || !live.isActive) return false;
                  const used = reservedByProductId.get(flavor.productId) ?? 0;
                  return used + flavor.quantity <= live.stockQuantity;
                });

                return (
                  <li
                    key={box.cartBoxId}
                    className="flex flex-col gap-2.5 rounded-lg border border-primary/25 bg-primary/[0.03] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Box
                            className="size-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          <p className="truncate text-sm font-semibold text-foreground">
                            {box.boxName}
                          </p>
                        </div>
                        <p className="font-mono text-xs text-muted-foreground tabular-nums">
                          {formatMoney(box.unitPriceCents)} per box ·{" "}
                          {box.capacity} cookies
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onEditBox(box)}
                          aria-label={`Edit flavors in ${box.boxName}`}
                          title="Edit flavors"
                          className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeBox(box.cartBoxId)}
                          aria-label={`Remove ${box.boxName}`}
                          className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Flavor Breakdown */}
                    <ul className="space-y-0.5 rounded-md border border-border/70 bg-background/70 px-2.5 py-1.5 text-xs text-muted-foreground">
                      {box.flavors.map((flavor) => (
                        <li
                          key={flavor.productId}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate text-foreground/90">
                            {flavor.name}
                          </span>
                          <span className="shrink-0 font-mono font-medium text-foreground tabular-nums">
                            ×{flavor.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-lg border border-border bg-card">
                        <button
                          type="button"
                          onClick={() => decrementBox(box.cartBoxId)}
                          aria-label={`Decrease quantity of ${box.boxName}`}
                          className="flex size-10 items-center justify-center text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Minus className="size-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-9 text-center font-mono text-sm font-semibold text-foreground tabular-nums">
                          {box.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={!canAddAnotherBox}
                          onClick={() => handleIncrementBox(box)}
                          aria-label={`Increase quantity of ${box.boxName}`}
                          className="flex size-10 items-center justify-center text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Plus className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                        {formatMoney(lineTotal)}
                      </span>
                    </div>
                  </li>
                );
              })}

              {/* Loose Items */}
              {items.map((item) => {
                const lineTotal = multiplyMinorUnits(
                  item.unitPriceCents,
                  item.quantity,
                );
                const totalReserved =
                  reservedByProductId.get(item.productId) ?? item.quantity;
                const atMax = totalReserved >= item.maxStock;

                return (
                  <li
                    key={item.productId}
                    className="flex flex-col gap-2 rounded-lg border border-border/80 bg-background/60 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {item.name}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground tabular-nums">
                          {formatMoney(item.unitPriceCents)} each
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-lg border border-border bg-card">
                        <button
                          type="button"
                          onClick={() => decrementItem(item.productId)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="flex size-10 items-center justify-center text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Minus className="size-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-9 text-center font-mono text-sm font-semibold text-foreground tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={atMax}
                          onClick={() => incrementItem(item.productId)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="flex size-10 items-center justify-center text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Plus className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                        {formatMoney(lineTotal)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </ScrollArea>

      {/* Totals & Primary CTA */}
      <div className="border-t border-border bg-card p-4">
        <div className="space-y-1.5 text-sm">
          {summary.discountCents > 0 ? (
            <>
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(summary.subtotalCents)}
                </span>
              </div>
              <div className="flex items-center justify-between text-status-healthy">
                <span>Discount</span>
                <span className="font-mono tabular-nums">
                  −{formatMoney(summary.discountCents)}
                </span>
              </div>
              <Separator className="my-2" />
            </>
          ) : null}
          <div className="flex items-baseline justify-between">
            <span className="font-heading text-base font-semibold text-foreground">
              Total
            </span>
            <span className="font-mono text-xl font-bold text-foreground tabular-nums">
              {formatMoney(summary.totalCents)}
            </span>
          </div>
        </div>

        <Button
          type="button"
          disabled={!hasEntries}
          onClick={onOpenCheckout}
          className="mt-4 h-12 w-full justify-between bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          <span>Checkout</span>
          <span className="font-mono text-sm tabular-nums">
            {formatMoney(summary.totalCents)}
          </span>
        </Button>
      </div>
    </aside>
  );
}
