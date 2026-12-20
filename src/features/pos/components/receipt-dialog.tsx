"use client";

import { useState } from "react";
import { Check, CheckCircle2, Printer, ShoppingBag } from "lucide-react";
import type { ReceiptOrder } from "@/features/pos/types";
import { formatShopDateTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ReceiptDialogProps {
  receipt: ReceiptOrder | null;
  mode?: "checkout" | "history";
  onClose: () => void;
}

type PaperWidth = "80mm" | "58mm";

export function ReceiptDialog({
  receipt,
  mode = "checkout",
  onClose,
}: ReceiptDialogProps) {
  const [paperWidth, setPaperWidth] = useState<PaperWidth>("80mm");
  const isHistory = mode === "history";

  if (!receipt) {
    return null;
  }

  const paymentLabel =
    receipt.paymentMethod === "gcash"
      ? "GCash"
      : receipt.paymentMethod === "card"
        ? "Card"
        : "Cash";

  return (
    <Dialog
      open={Boolean(receipt)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="no-print">
          <div className="flex items-center justify-between gap-2 pr-6">
            <DialogTitle className="flex items-center gap-2 font-heading text-lg">
              <CheckCircle2
                className="size-5 text-status-healthy"
                aria-hidden="true"
              />
              Order Receipt
            </DialogTitle>
            <div
              className="inline-flex rounded-md border border-border bg-secondary p-0.5 text-xs"
              role="radiogroup"
              aria-label="Thermal paper width"
            >
              {(["80mm", "58mm"] as const).map((width) => (
                <button
                  key={width}
                  type="button"
                  role="radio"
                  aria-checked={paperWidth === width}
                  onClick={() => setPaperWidth(width)}
                  className={cn(
                    "rounded px-2 py-1 font-mono text-xs transition-colors",
                    paperWidth === width
                      ? "bg-card font-semibold text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {width}
                </button>
              ))}
            </div>
          </div>
          <DialogDescription>
            {isHistory
              ? "Review or print this order receipt."
              : "Print this receipt or start a new order."}
          </DialogDescription>
        </DialogHeader>

        {/* Printable Thermal Receipt Sheet */}
        <DialogBody className="max-h-[70vh] py-0.5 print:mx-0 print:max-h-none print:overflow-visible print:px-0">
          <div
            className={cn(
              "mx-auto w-full rounded-lg border border-dashed border-border bg-white p-5 font-mono text-xs text-[#261815] tabular-nums",
              paperWidth === "80mm"
                ? "receipt-print-80mm"
                : "receipt-print-58mm max-w-[260px]",
            )}
          >
          <div className="space-y-0.5 text-center">
            <p className="font-heading text-lg font-bold tracking-tight text-[#9d1a1f]">
              Love Cee
            </p>
            <p className="text-[11px] text-[#63524a]">Cookie Shop</p>
            <p className="pt-1 text-[11px] font-semibold">
              {receipt.receiptNumber}
            </p>
            <p className="text-[11px] text-[#63524a]">
              {formatShopDateTime(receipt.createdAt)}
            </p>
          </div>

          <div className="my-3 border-t border-dashed border-[#d6cbb8]" />

          <div className="space-y-0.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#63524a]">Cashier:</span>
              <span>{receipt.cashierName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#63524a]">Payment:</span>
              <span>{paymentLabel}</span>
            </div>
            {receipt.customerName ? (
              <div className="flex justify-between">
                <span className="text-[#63524a]">
                  {receipt.customerName === "Walk-in" ||
                  receipt.customerName === "Online"
                    ? "Order Type:"
                    : "Customer:"}
                </span>
                <span>{receipt.customerName}</span>
              </div>
            ) : null}
          </div>

          <div className="my-3 border-t border-dashed border-[#d6cbb8]" />

          <ul className="space-y-2.5">
            {(receipt.boxes ?? []).map((box) => (
              <li key={`box-${box.id}`} className="space-y-1">
                <p className="font-sans text-xs font-semibold text-[#261815]">
                  {box.boxName}
                </p>
                <div className="flex justify-between text-[11px] text-[#63524a]">
                  <span>
                    {box.quantity} × {formatMoney(box.unitPriceCents)}
                  </span>
                  <span className="font-semibold text-[#261815]">
                    {formatMoney(box.lineTotalCents)}
                  </span>
                </div>
                {box.flavors.length > 0 ? (
                  <ul className="space-y-0.5 pl-2.5 text-[11px] text-[#63524a]">
                    {box.flavors.map((flavor) => (
                      <li
                        key={`${box.id}-${flavor.productId}`}
                        className="flex justify-between gap-2"
                      >
                        <span className="truncate">
                          · {flavor.quantityPerBox}× {flavor.productName}
                        </span>
                        {box.quantity > 1 ? (
                          <span className="shrink-0">
                            ({flavor.totalQuantity} total)
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}

            {receipt.items.map((item) => (
              <li key={item.id} className="space-y-0.5">
                <p className="font-sans text-xs font-medium text-[#261815]">
                  {item.productName}
                </p>
                <div className="flex justify-between text-[11px] text-[#63524a]">
                  <span>
                    {item.quantity} × {formatMoney(item.unitPriceCents)}
                  </span>
                  <span className="font-semibold text-[#261815]">
                    {formatMoney(item.lineTotalCents)}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <div className="my-3 border-t border-dashed border-[#d6cbb8]" />

          <div className="space-y-1 text-[11px]">
            {receipt.discountCents > 0 ? (
              <>
                <div className="flex justify-between">
                  <span className="text-[#63524a]">Subtotal</span>
                  <span>{formatMoney(receipt.subtotalCents)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#63524a]">Discount</span>
                  <span>−{formatMoney(receipt.discountCents)}</span>
                </div>
              </>
            ) : null}
            <div className="flex justify-between pt-1 text-sm font-bold text-[#261815]">
              <span>TOTAL</span>
              <span>{formatMoney(receipt.totalCents)}</span>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-[#63524a]">Paid ({paymentLabel})</span>
              <span>{formatMoney(receipt.tenderedCents)}</span>
            </div>
            {receipt.paymentMethod === "cash" ? (
              <div className="flex justify-between font-semibold">
                <span>Change</span>
                <span>{formatMoney(receipt.changeCents)}</span>
              </div>
            ) : null}
          </div>

          {receipt.notes ? (
            <>
              <div className="my-3 border-t border-dashed border-[#d6cbb8]" />
              <p className="text-[11px] text-[#63524a]">Note: {receipt.notes}</p>
            </>
          ) : null}

          <div className="mt-4 border-t border-dashed border-[#d6cbb8] pt-3 text-center text-[11px] text-[#63524a]">
            <p>Thank you for supporting Love Cee!</p>
            <p>Baked fresh daily.</p>
          </div>
          </div>
        </DialogBody>

        <DialogFooter className="no-print">
          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
            className="h-11 w-full gap-2 px-5 sm:flex-1"
          >
            <Printer className="size-4" aria-hidden="true" />
            Print Receipt
          </Button>
          <InteractiveHoverButton
            type="button"
            onClick={onClose}
            icon={
              isHistory ? (
                <Check className="size-4" />
              ) : (
                <ShoppingBag className="size-4" />
              )
            }
            className="h-11 w-full px-5 sm:flex-1"
          >
            {isHistory ? "Done" : "New Order"}
          </InteractiveHoverButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
