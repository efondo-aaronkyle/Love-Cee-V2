"use client";

import { useState } from "react";
import {
  ArrowRight,
  Loader2,
  Minus,
  PackageCheck,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { useAdjustStock } from "@/features/inventory/hooks/use-inventory";
import type { StockAdjustmentMode } from "@/features/inventory/schemas";
import type { ProductItem } from "@/features/inventory/types";
import { ApiClientError } from "@/lib/api-client";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface AdjustStockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: ProductItem | null;
}

const MODE_OPTIONS: readonly {
  value: StockAdjustmentMode;
  label: string;
  icon: typeof Plus;
}[] = [
  { value: "restock", label: "Restock (+)", icon: Plus },
  { value: "deduct", label: "Deduct (−)", icon: Minus },
  { value: "set", label: "Set Count (=)", icon: SlidersHorizontal },
];

function AdjustStockForm({
  product,
  onClose,
}: {
  product: ProductItem;
  onClose: () => void;
}) {
  const adjustMutation = useAdjustStock();
  const [mode, setMode] = useState<StockAdjustmentMode>("restock");
  const [quantityText, setQuantityText] = useState("10");
  const [note, setNote] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const parsedQty = /^\d+$/.test(quantityText.trim())
    ? Number(quantityText.trim())
    : NaN;

  const resultingStock = Number.isNaN(parsedQty)
    ? null
    : mode === "restock"
      ? product.stockQuantity + parsedQty
      : mode === "deduct"
        ? product.stockQuantity - parsedQty
        : parsedQty;

  const isNegativeResult = resultingStock !== null && resultingStock < 0;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (Number.isNaN(parsedQty)) {
      setErrorMessage("Enter a valid whole number for quantity.");
      return;
    }

    if ((mode === "restock" || mode === "deduct") && parsedQty < 1) {
      setErrorMessage("Quantity must be at least 1.");
      return;
    }

    if (isNegativeResult) {
      setErrorMessage(
        `Cannot deduct ${parsedQty}; only ${product.stockQuantity} currently in stock.`,
      );
      return;
    }

    if (note.trim().length < 3) {
      setErrorMessage("Enter a short reason (at least 3 characters).");
      return;
    }

    try {
      const result = await adjustMutation.mutateAsync({
        id: product.id,
        input: {
          mode,
          quantity: parsedQty,
          note: note.trim(),
        },
      });

      toast.success(
        `${product.name} stock updated to ${result.product.stockQuantity}`,
      );
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Stock adjustment failed. Please try again.");
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <DialogBody className="space-y-4 py-0.5">
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      <div
        className="grid grid-cols-3 gap-2"
        role="radiogroup"
        aria-label="Stock adjustment mode"
      >
        {MODE_OPTIONS.map((option) => {
          const Icon = option.icon;
          const active = mode === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setMode(option.value);
                if (option.value === "set") {
                  setQuantityText(String(product.stockQuantity));
                } else if (quantityText === "0") {
                  setQuantityText("5");
                }
              }}
              className={cn(
                "flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:bg-secondary",
              )}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/45 px-4 py-3">
        <div>
          <p className="text-xs text-muted-foreground">Current</p>
          <p className="font-mono text-lg font-semibold text-foreground tabular-nums">
            {product.stockQuantity}
          </p>
        </div>
        <ArrowRight
          className="size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Resulting Stock</p>
          <p
            className={cn(
              "font-mono text-lg font-semibold tabular-nums",
              isNegativeResult
                ? "text-destructive"
                : resultingStock !== null &&
                    resultingStock <= product.lowStockThreshold
                  ? "text-status-low"
                  : "text-status-healthy",
            )}
          >
            {resultingStock === null ? "—" : resultingStock}
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="adjust-quantity">
          {mode === "set" ? "New Stock Count" : "Quantity"}
        </Label>
        <Input
          id="adjust-quantity"
          type="text"
          inputMode="numeric"
          value={quantityText}
          onChange={(event) => setQuantityText(event.target.value)}
          className="h-11 bg-background font-mono text-base tabular-nums"
          autoFocus
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="adjust-note">Reason / Movement Note</Label>
        <Textarea
          id="adjust-note"
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="e.g. Fresh afternoon bake batch, damaged display item, EOD count"
          className="bg-background"
        />
      </div>
      </DialogBody>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={adjustMutation.isPending}
          onClick={onClose}
          className="h-11 w-full px-5 sm:flex-1"
        >
          Cancel
        </Button>
        <InteractiveHoverButton
          type="submit"
          disabled={adjustMutation.isPending || isNegativeResult}
          icon={
            adjustMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <PackageCheck className="size-4" />
            )
          }
          className="h-11 w-full px-5 sm:flex-1"
        >
          {adjustMutation.isPending ? "Updating…" : "Apply Stock Change"}
        </InteractiveHoverButton>
      </DialogFooter>
    </form>
  );
}

export function AdjustStockDialog({
  open,
  onOpenChange,
  product,
}: AdjustStockDialogProps) {
  if (!product) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Adjust Stock
          </DialogTitle>
          <DialogDescription>
            {product.name}{" "}
            <span className="font-mono text-xs">({product.sku})</span>
          </DialogDescription>
        </DialogHeader>

        <AdjustStockForm
          key={`${product.id}-${product.stockQuantity}`}
          product={product}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
