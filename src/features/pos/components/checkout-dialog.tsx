"use client";

import { useState } from "react";
import { Banknote, CreditCard, Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { useCheckoutOrder } from "@/features/pos/hooks/use-pos";
import {
  computeCartSummary,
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
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
  { value: "card", label: "Card", icon: CreditCard },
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
  const paymentMethod = useCartStore((state) => state.paymentMethod);
  const discountCents = useCartStore((state) => state.discountCents);
  const customerName = useCartStore((state) => state.customerName);
  const notes = useCartStore((state) => state.notes);
  const idempotencyKey = useCartStore((state) => state.idempotencyKey);

  const setPaymentMethod = useCartStore((state) => state.setPaymentMethod);
  const setDiscountCents = useCartStore((state) => state.setDiscountCents);
  const setCustomerName = useCartStore((state) => state.setCustomerName);
  const setNotes = useCartStore((state) => state.setNotes);
  const clearCart = useCartStore((state) => state.clearCart);

  const checkoutMutation = useCheckoutOrder();

  const initialSummary = computeCartSummary(
    items.map((i) => ({
      unitPriceCents: i.unitPriceCents,
      quantity: i.quantity,
    })),
    discountCents,
    0,
  );

  const [tenderedText, setTenderedText] = useState(
    fromMinorUnits(initialSummary.totalCents).toFixed(2),
  );
  const [discountText, setDiscountText] = useState(
    discountCents > 0 ? fromMinorUnits(discountCents).toFixed(2) : "",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const parsedTenderedCents =
    /^\d+(\.\d{1,2})?$/.test(tenderedText.trim())
      ? toMinorUnits(Number(tenderedText.trim()))
      : 0;

  const summary = computeCartSummary(
    items.map((i) => ({
      unitPriceCents: i.unitPriceCents,
      quantity: i.quantity,
    })),
    discountCents,
    paymentMethod === "cash" ? parsedTenderedCents : initialSummary.totalCents,
  );

  const effectiveTenderedCents =
    paymentMethod === "cash" ? parsedTenderedCents : summary.totalCents;

  const canSubmit =
    items.length > 0 &&
    !checkoutMutation.isPending &&
    (paymentMethod !== "cash" || effectiveTenderedCents >= summary.totalCents);

  function handleDiscountChange(rawValue: string) {
    setDiscountText(rawValue);
    const trimmed = rawValue.trim();
    if (trimmed === "") {
      setDiscountCents(0);
      return;
    }
    if (/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      setDiscountCents(toMinorUnits(Number(trimmed)));
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (paymentMethod === "cash" && effectiveTenderedCents < summary.totalCents) {
      setErrorMessage("Cash tendered is less than the total due.");
      return;
    }

    try {
      const response = await checkoutMutation.mutateAsync({
        idempotencyKey,
        paymentMethod,
        discountCents: summary.discountCents,
        tenderedCents: effectiveTenderedCents,
        customerName: customerName.trim() || null,
        notes: notes.trim() || null,
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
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
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
          className="grid grid-cols-3 gap-2"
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
                    ? "border-primary bg-primary text-primary-foreground"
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

      {/* Discount + Customer Name */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="checkout-discount">Discount (PHP)</Label>
          <Input
            id="checkout-discount"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={discountText}
            onChange={(event) => handleDiscountChange(event.target.value)}
            className="h-10 bg-background font-mono tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="checkout-customer">Customer (Optional)</Label>
          <Input
            id="checkout-customer"
            type="text"
            placeholder="Walk-in"
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
            className="h-10 bg-background"
          />
        </div>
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
          placeholder="e.g. Box of 6, less ice, gift ribbon"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="h-10 bg-background"
        />
      </div>

      {/* Totals Breakdown */}
      <div className="space-y-2 rounded-xl border border-border bg-secondary/45 p-4 text-sm">
        <div className="flex justify-between text-muted-foreground">
          <span>Items ({summary.itemCount})</span>
          <span className="font-mono tabular-nums">
            {formatMoney(summary.subtotalCents)}
          </span>
        </div>
        {summary.discountCents > 0 ? (
          <div className="flex justify-between text-status-healthy">
            <span>Discount</span>
            <span className="font-mono tabular-nums">
              −{formatMoney(summary.discountCents)}
            </span>
          </div>
        ) : null}
        <Separator />
        <div className="flex items-baseline justify-between">
          <span className="font-heading text-base font-semibold text-foreground">
            Total Due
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

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={checkoutMutation.isPending}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={!canSubmit}
          className="h-11 bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          {checkoutMutation.isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Processing…
            </>
          ) : (
            `Confirm Payment (${formatMoney(summary.totalCents)})`
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CheckoutDialog({
  open,
  onOpenChange,
  onCheckoutComplete,
}: CheckoutDialogProps) {
  const idempotencyKey = useCartStore((state) => state.idempotencyKey);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Complete Counter Checkout
          </DialogTitle>
          <DialogDescription>
            Verify payment details to deduct stock and generate the customer
            receipt.
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <CheckoutFormBody
            key={idempotencyKey}
            onClose={() => onOpenChange(false)}
            onCheckoutComplete={onCheckoutComplete}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
