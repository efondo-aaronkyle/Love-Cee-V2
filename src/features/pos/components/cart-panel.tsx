"use client";

import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { IconStack } from "@/components/reui/icon-stack";
import { computeCartSummary } from "@/features/pos/schemas";
import { useCartStore } from "@/features/pos/store/cart-store";
import { formatMoney, multiplyMinorUnits } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

interface CartPanelProps {
  onOpenCheckout: () => void;
}

export function CartPanel({ onOpenCheckout }: CartPanelProps) {
  const items = useCartStore((state) => state.items);
  const discountCents = useCartStore((state) => state.discountCents);
  const incrementItem = useCartStore((state) => state.incrementItem);
  const decrementItem = useCartStore((state) => state.decrementItem);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);

  const summary = computeCartSummary(
    items.map((item) => ({
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
    })),
    discountCents,
    0,
  );

  return (
    <aside
      aria-label="Order summary"
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-card lg:sticky lg:top-22 lg:max-h-[calc(100vh-7rem)]"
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

        {items.length > 0 ? (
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

      {/* Cart Items */}
      <ScrollArea className="max-h-[380px] min-h-0 flex-1 lg:max-h-none">
        <div className="py-3 pr-4 pl-4">
          {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 py-10 text-center">
            <IconStack aria-hidden="true" className="h-20 w-18">
              <ShoppingBag className="size-4" />
            </IconStack>
            <div className="space-y-1">
              <p className="font-heading text-sm font-medium text-foreground">
                Order is empty
              </p>
              <p className="max-w-52 text-xs text-muted-foreground">
                Select an item from the menu to start an order.
              </p>
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const lineTotal = multiplyMinorUnits(
                item.unitPriceCents,
                item.quantity,
              );
              const atMax = item.quantity >= item.maxStock;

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
          disabled={items.length === 0}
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
