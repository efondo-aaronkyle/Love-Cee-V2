"use client";

import { useState } from "react";
import {
  Banknote,
  CheckCircle2,
  Globe,
  Loader2,
  Smartphone,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import { useCheckoutOrder } from "@/features/pos/hooks/use-pos";
import {
  calculateDiscountCents,
  computeCartSummary,
  type DiscountMode,
  type OrderTypeOption,
  type PaymentMethodOption,
} from "@/features/pos/schemas";
import { useCartStore } from "@/features/pos/store/cart-store";
import type { ReceiptOrder } from "@/features/pos/types";
import { ApiClientError } from "@/lib/api-client";
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

interface CheckoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCheckoutComplete: (receipt: ReceiptOrder) => void;
}

const PAYMENT_OPTIONS: readonly {
  value: PaymentMethodOption;
  label: string;
  icon: typeof Banknote;
}[] = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "gcash", label: "GCash", icon: Smartphone },
];

const ORDER_TYPE_OPTIONS: readonly {
  value: OrderTypeOption;
  label: string;
  description: string;
  icon: typeof Store;
}[] = [
  {
    value: "Walk-in",
    label: "Walk-in",
    description: "In-store counter",
    icon: Store,
  },
  {
    value: "Online",
    label: "Online",
    description: "Pickup or delivery",
    icon: Globe,
  },
];

const QUICK_CASH_PRESETS = [10000, 20000, 50000, 100000] as const; // ₱100, ₱200, ₱500, ₱1,000

function CheckoutFormBody({
  onClose,
  onCheckoutComplete,
}: {
  onClose: () => void;
  onCheckoutComplete: (receipt: ReceiptOrder) => void;
}) {
  const items = useCartStore((state) => state.items);
  const boxes = useCartStore((state) => state.boxes);
  const paymentMethod = useCartStore((state) => state.paymentMethod);
  const discountMode = useCartStore((state) => state.discountMode);
  const discountCents = useCartStore((state) => state.discountCents);
  const orderType = useCartStore((state) => state.orderType);
  const notes = useCartStore((state) => state.notes);
  const idempotencyKey = useCartStore((state) => state.idempotencyKey);

  const setPaymentMethod = useCartStore((state) => state.setPaymentMethod);
  const setDiscountMode = useCartStore((state) => state.setDiscountMode);
  const setDiscountCents = useCartStore((state) => state.setDiscountCents);
  const setOrderType = useCartStore((state) => state.setOrderType);
  const setNotes = useCartStore((state) => state.setNotes);
  const clearCart = useCartStore((state) => state.clearCart);

  const checkoutMutation = useCheckoutOrder();

  const summaryLines = [
    ...items.map((i) => ({
      unitPriceCents: i.unitPriceCents,
      quantity: i.quantity,
    })),
    ...boxes.map((b) => ({
      unitPriceCents: b.unitPriceCents,
      quantity: b.quantity,
    })),
  ];

  const initialSummary = computeCartSummary(summaryLines, discountCents, 0);

  const [tenderedText, setTenderedText] = useState(
    fromMinorUnits(initialSummary.totalCents).toFixed(2),
  );
  const [discountText, setDiscountText] = useState(
    discountCents > 0 && discountMode === "amount"
      ? fromMinorUnits(discountCents).toFixed(2)
      : "",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const parsedTenderedCents = /^\d+(\.\d{1,2})?$/.test(tenderedText.trim())
    ? toMinorUnits(Number(tenderedText.trim()))
    : 0;

  const summary = computeCartSummary(
    summaryLines,
    discountCents,
    paymentMethod === "cash" ? parsedTenderedCents : initialSummary.totalCents,
  );

  const effectiveTenderedCents =
    paymentMethod === "cash" ? parsedTenderedCents : summary.totalCents;

  const parsedPercent =
    discountMode === "percent" && /^\d+(\.\d{1,2})?$/.test(discountText.trim())
      ? Math.min(100, Number(discountText.trim()))
      : 0;

  const hasEntries = items.length > 0 || boxes.length > 0;
  const canSubmit =
    hasEntries &&
    !checkoutMutation.isPending &&
    (paymentMethod !== "cash" || effectiveTenderedCents >= summary.totalCents);

  function handleDiscountModeChange(nextMode: DiscountMode) {
    if (nextMode === discountMode) return;
    setDiscountMode(nextMode);
    setDiscountText("");
  }

  function handleDiscountChange(rawValue: string) {
    setDiscountText(rawValue);
    const trimmed = rawValue.trim();
    if (trimmed === "") {
      setDiscountCents(0);
      return;
    }
    if (/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      const numeric = Number(trimmed);
      setDiscountCents(
        calculateDiscountCents(summary.subtotalCents, discountMode, numeric),
      );
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (
      paymentMethod === "cash" &&
      effectiveTenderedCents < summary.totalCents
    ) {
      setErrorMessage("Cash tendered is less than the total due.");
      return;
    }

    try {
      const response = await checkoutMutation.mutateAsync({
        idempotencyKey,
        paymentMethod,
        discountCents: summary.discountCents,
        tenderedCents: effectiveTenderedCents,
        customerName: orderType,
        notes: notes.trim() || null,
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        boxes: boxes.map((box) => ({
          cookieBoxId: box.cookieBoxId,
          quantity: box.quantity,
          flavors: box.flavors.map((flavor) => ({
            productId: flavor.productId,
            quantity: flavor.quantity,
          })),
        })),
      });

      clearCart();
      toast.success(`Order ${response.receipt.receiptNumber} completed`);
      onClose();
      onCheckoutComplete(response.receipt);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Checkout failed. Please verify stock and try again.");
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <DialogBody className="space-y-4 py-0.5">
        {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      {/* Payment Method */}
      <div className="space-y-1.5">
        <Label>Payment Method</Label>
        <div
          className="grid grid-cols-2 gap-2"
          role="radiogroup"
          aria-label="Payment method"
        >
          {PAYMENT_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = paymentMethod === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPaymentMethod(option.value)}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors",
                  active
                    ? "border-primary bg-primary/10 font-semibold text-primary shadow-2xs"
                    : "border-border bg-background text-foreground hover:bg-secondary",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Order Type */}
      <div className="space-y-1.5">
        <Label>Order Type</Label>
        <div
          className="grid grid-cols-2 gap-2"
          role="radiogroup"
          aria-label="Order type"
        >
          {ORDER_TYPE_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = orderType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setOrderType(option.value)}
                className={cn(
                  "flex min-h-12 items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors",
                  active
                    ? "border-primary bg-primary/10 text-primary shadow-2xs"
                    : "border-border bg-background text-foreground hover:bg-secondary",
                )}
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-md",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block text-sm font-semibold">
                    {option.label}
                  </span>
                  <span
                    className={cn(
                      "block text-[11px]",
                      active ? "text-primary/80" : "text-muted-foreground",
                    )}
                  >
                    {option.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Discount (Amount or Percentage) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="checkout-discount">
            Discount ({discountMode === "percent" ? "%" : "PHP"})
          </Label>
          <div
            className="inline-flex rounded-md border border-border bg-secondary/70 p-0.5 text-xs"
            role="radiogroup"
            aria-label="Discount type"
          >
            <button
              type="button"
              role="radio"
              aria-checked={discountMode === "amount"}
              onClick={() => handleDiscountModeChange("amount")}
              className={cn(
                "rounded px-2.5 py-1 font-medium transition-colors",
                discountMode === "amount"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              ₱ Amount
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={discountMode === "percent"}
              onClick={() => handleDiscountModeChange("percent")}
              className={cn(
                "rounded px-2.5 py-1 font-medium transition-colors",
                discountMode === "percent"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              % Percent
            </button>
          </div>
        </div>
        <div className="relative">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-sm text-muted-foreground"
          >
            {discountMode === "percent" ? "%" : "₱"}
          </span>
          <Input
            id="checkout-discount"
            type="text"
            inputMode="decimal"
            placeholder={discountMode === "percent" ? "0" : "0.00"}
            value={discountText}
            onChange={(event) => handleDiscountChange(event.target.value)}
            className="h-10 bg-background pl-8 font-mono tabular-nums"
          />
        </div>
        {discountMode === "percent" && summary.discountCents > 0 ? (
          <p className="font-mono text-xs text-status-healthy tabular-nums">
            {parsedPercent}% off → −{formatMoney(summary.discountCents)}
          </p>
        ) : null}
      </div>

      {/* Cash Tender Controls */}
      {paymentMethod === "cash" ? (
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <Label htmlFor="checkout-tendered">Cash Received (PHP)</Label>
            <Input
              id="checkout-tendered"
              type="text"
              inputMode="decimal"
              value={tenderedText}
              onChange={(event) => setTenderedText(event.target.value)}
              className="h-11 bg-background font-mono text-lg font-semibold tabular-nums"
              autoFocus
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 bg-background font-mono text-xs tabular-nums"
              onClick={() =>
                setTenderedText(fromMinorUnits(summary.totalCents).toFixed(2))
              }
            >
              Exact
            </Button>
            {QUICK_CASH_PRESETS.map((preset) => (
              <Button
                key={preset}
                type="button"
                variant="outline"
                size="sm"
                className="h-9 bg-background font-mono text-xs tabular-nums"
                onClick={() =>
                  setTenderedText(fromMinorUnits(preset).toFixed(2))
                }
              >
                {formatMoney(preset)}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Optional Order Note */}
      <div className="space-y-1.5">
        <Label htmlFor="checkout-notes">Order Note (Optional)</Label>
        <Input
          id="checkout-notes"
          type="text"
          placeholder="e.g. Box of 6, gift ribbon, no nuts"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="h-10 bg-background"
        />
      </div>

      {/* Totals Breakdown */}
      <div className="space-y-2 rounded-xl border border-border bg-secondary/45 p-4 text-sm">
        {summary.discountCents > 0 ? (
          <>
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal ({summary.itemCount} items)</span>
              <span className="font-mono tabular-nums">
                {formatMoney(summary.subtotalCents)}
              </span>
            </div>
            <div className="flex justify-between text-status-healthy">
              <span>
                Discount
                {discountMode === "percent" && parsedPercent > 0
                  ? ` (${parsedPercent}%)`
                  : ""}
              </span>
              <span className="font-mono tabular-nums">
                −{formatMoney(summary.discountCents)}
              </span>
            </div>
            <Separator />
          </>
        ) : null}
        <div className="flex items-baseline justify-between">
          <span className="font-heading text-base font-semibold text-foreground">
            Total Due{" "}
            {summary.discountCents === 0 ? (
              <span className="font-sans text-xs font-normal text-muted-foreground">
                ({summary.itemCount} {summary.itemCount === 1 ? "item" : "items"})
              </span>
            ) : null}
          </span>
          <span className="font-mono text-xl font-bold text-foreground tabular-nums">
            {formatMoney(summary.totalCents)}
          </span>
        </div>

        {paymentMethod === "cash" ? (
          <div className="flex items-baseline justify-between pt-1">
            <span className="text-xs font-medium text-muted-foreground">
              {summary.change.isSufficient ? "Change Due" : "Remaining"}
            </span>
            <span
              className={cn(
                "font-mono text-base font-semibold tabular-nums",
                summary.change.isSufficient
                  ? "text-status-healthy"
                  : "text-destructive",
              )}
            >
              {summary.change.isSufficient
                ? formatMoney(summary.change.changeMinor)
                : formatMoney(summary.change.shortfallMinor)}
            </span>
          </div>
        ) : null}
      </div>
      </DialogBody>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={checkoutMutation.isPending}
          onClick={onClose}
          className="h-11 w-full px-5 sm:flex-1"
        >
          Cancel
        </Button>
        <InteractiveHoverButton
          type="submit"
          disabled={!canSubmit}
          icon={
            checkoutMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CheckCircle2 className="size-4" />
            )
          }
          className="h-11 w-full px-5 sm:flex-1"
        >
          {checkoutMutation.isPending ? "Processing…" : "Confirm Payment"}
        </InteractiveHoverButton>
      </DialogFooter>
    </form>
  );
}

export function CheckoutDialog({
  open,
  onOpenChange,
  onCheckoutComplete,
}: CheckoutDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Complete Counter Checkout
          </DialogTitle>
          <DialogDescription>
            Review payment details to complete the order and print a receipt.
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <CheckoutFormBody
            onClose={() => onOpenChange(false)}
            onCheckoutComplete={onCheckoutComplete}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
