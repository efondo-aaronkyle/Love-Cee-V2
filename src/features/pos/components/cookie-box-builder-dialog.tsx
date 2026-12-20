"use client";

import { useMemo, useState } from "react";
import { Box, Check, CheckCircle2, Minus, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  calculateCookieBoxRetailValueCents,
  calculateCookieBoxUnitPriceCents,
  formatCookieBoxPricingLabel,
  formatCookieBoxRuleLabel,
} from "@/features/cookie-boxes/lib/pricing";
import type { CookieBoxItem } from "@/features/cookie-boxes/types";
import type { ProductItem } from "@/features/inventory/types";
import {
  computeReservedStockByProductId,
  useCartStore,
  type CartBoxItem,
} from "@/features/pos/store/cart-store";
import { formatMoney } from "@/lib/money";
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
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";

interface CookieBoxBuilderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  presets: readonly CookieBoxItem[];
  cookieProducts: readonly ProductItem[];
  allProducts: readonly ProductItem[];
  editingBox?: CartBoxItem | null;
}

function CookieBoxBuilderBody({
  presets,
  cookieProducts,
  allProducts,
  editingBox,
  onClose,
}: {
  presets: readonly CookieBoxItem[];
  cookieProducts: readonly ProductItem[];
  allProducts: readonly ProductItem[];
  editingBox?: CartBoxItem | null;
  onClose: () => void;
}) {
  const items = useCartStore((state) => state.items);
  const boxes = useCartStore((state) => state.boxes);
  const saveBox = useCartStore((state) => state.saveBox);

  const initialPresetId = useMemo(() => {
    if (editingBox) {
      const match = presets.find((p) => p.id === editingBox.cookieBoxId);
      if (match) return match.id;
    }
    return presets[0]?.id ?? 0;
  }, [editingBox, presets]);

  const [selectedPresetId, setSelectedPresetId] =
    useState<number>(initialPresetId);

  const [quantities, setQuantities] = useState<Record<number, number>>(() => {
    if (!editingBox) return {};
    const initial: Record<number, number> = {};
    for (const flavor of editingBox.flavors) {
      initial[flavor.productId] = flavor.quantity;
    }
    return initial;
  });

  const activePreset =
    presets.find((p) => p.id === selectedPresetId) ?? presets[0] ?? null;

  const boxMultiplier = editingBox?.quantity ?? 1;

  // Reserved stock from loose items + OTHER boxes in cart (excluding this box if editing).
  const reservedOutside = useMemo(
    () =>
      computeReservedStockByProductId(items, boxes, editingBox?.cartBoxId),
    [items, boxes, editingBox?.cartBoxId],
  );

  // Show in-stock cookies first so cashiers never have to scroll past sold-out flavors.
  const orderedCookieProducts = useMemo(() => {
    return [...cookieProducts].sort((a, b) => {
      const aLeft = Math.max(0, a.stockQuantity - (reservedOutside.get(a.id) ?? 0));
      const bLeft = Math.max(0, b.stockQuantity - (reservedOutside.get(b.id) ?? 0));
      const aInStock = aLeft >= boxMultiplier ? 1 : 0;
      const bInStock = bLeft >= boxMultiplier ? 1 : 0;
      if (aInStock !== bInStock) return bInStock - aInStock;
      return a.name.localeCompare(b.name);
    });
  }, [cookieProducts, reservedOutside, boxMultiplier]);

  const totalPicked = useMemo(
    () => Object.values(quantities).reduce((sum, qty) => sum + qty, 0),
    [quantities],
  );

  const selectedFlavorLines = useMemo(() => {
    return cookieProducts
      .map((product) => ({
        product,
        quantity: quantities[product.id] ?? 0,
      }))
      .filter((entry) => entry.quantity > 0);
  }, [cookieProducts, quantities]);

  const liveUnitPriceCents = useMemo(() => {
    if (!activePreset) return 0;
    return calculateCookieBoxUnitPriceCents(
      activePreset,
      selectedFlavorLines.map(({ product, quantity }) => ({
        productId: product.id,
        unitPriceCents: product.priceCents,
        quantity,
      })),
    );
  }, [activePreset, selectedFlavorLines]);

  const liveRetailValueCents = useMemo(
    () =>
      calculateCookieBoxRetailValueCents(
        selectedFlavorLines.map(({ product, quantity }) => ({
          productId: product.id,
          unitPriceCents: product.priceCents,
          quantity,
        })),
      ),
    [selectedFlavorLines],
  );

  if (!activePreset) {
    return (
      <div className="py-6 text-center text-sm text-muted-foreground">
        No cookie box options are available right now.
      </div>
    );
  }

  const remainingSlots = Math.max(0, activePreset.capacity - totalPicked);
  const isComplete = totalPicked === activePreset.capacity;
  const savingsCents =
    isComplete && liveRetailValueCents > liveUnitPriceCents
      ? liveRetailValueCents - liveUnitPriceCents
      : 0;

  function getMaxAllowedForProduct(product: ProductItem): number {
    if (!activePreset || !product.isActive) return 0;
    const alreadyReserved = reservedOutside.get(product.id) ?? 0;
    const stockAvailable = Math.max(0, product.stockQuantity - alreadyReserved);
    const maxByStock = Math.floor(stockAvailable / boxMultiplier);
    const maxByRule =
      activePreset.maxPerFlavor !== null
        ? activePreset.maxPerFlavor
        : activePreset.capacity;
    return Math.min(maxByStock, maxByRule, activePreset.capacity);
  }

  function handleSelectPreset(preset: CookieBoxItem) {
    setSelectedPresetId(preset.id);
    // Trim existing selections cleanly to fit the newly chosen box rules.
    setQuantities((prev) => {
      const next: Record<number, number> = {};
      let runningTotal = 0;

      for (const product of cookieProducts) {
        const current = prev[product.id] ?? 0;
        if (current <= 0) continue;
        const capPerFlavor =
          preset.maxPerFlavor !== null ? preset.maxPerFlavor : preset.capacity;
        const allowed = Math.min(
          current,
          capPerFlavor,
          Math.max(0, preset.capacity - runningTotal),
        );
        if (allowed > 0) {
          next[product.id] = allowed;
          runningTotal += allowed;
        }
      }

      return next;
    });
  }

  function incrementFlavor(product: ProductItem) {
    if (!activePreset || remainingSlots <= 0) return;
    const current = quantities[product.id] ?? 0;
    const maxAllowed = getMaxAllowedForProduct(product);
    if (current >= maxAllowed) return;

    setQuantities((prev) => ({
      ...prev,
      [product.id]: current + 1,
    }));
  }

  function decrementFlavor(productId: number) {
    const current = quantities[productId] ?? 0;
    if (current <= 0) return;

    setQuantities((prev) => {
      const next = { ...prev };
      if (current <= 1) {
        delete next[productId];
      } else {
        next[productId] = current - 1;
      }
      return next;
    });
  }

  function fillRemainingWithFlavor(product: ProductItem) {
    if (!activePreset || remainingSlots <= 0) return;
    const current = quantities[product.id] ?? 0;
    const maxAllowed = getMaxAllowedForProduct(product);
    const addable = Math.min(remainingSlots, Math.max(0, maxAllowed - current));
    if (addable <= 0) return;

    setQuantities((prev) => ({
      ...prev,
      [product.id]: current + addable,
    }));
  }

  function handleClearSelections() {
    setQuantities({});
  }

  function handleConfirm() {
    if (!activePreset || !isComplete) return;

    const flavors = selectedFlavorLines.map(({ product, quantity }) => ({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      unitPriceCents: product.priceCents,
      quantity,
    }));

    const result = saveBox({
      preset: activePreset,
      flavors,
      products: allProducts,
      editingCartBoxId: editingBox?.cartBoxId,
    });

    if (!result.saved) {
      toast.warning(result.reason ?? "Could not add cookie box");
      return;
    }

    toast.success(
      editingBox
        ? `Updated ${activePreset.name}`
        : `Added ${activePreset.name} to order`,
    );
    onClose();
  }

  return (
    <div className="flex flex-col gap-3.5">
      <DialogBody className="max-h-[58vh] space-y-3.5 py-0.5">
        {/* Step 1: Pick a Box */}
        <div className="space-y-2">
          <p className="font-heading text-xs font-semibold text-muted-foreground">
            1. Pick a Box
          </p>
          <div
            className="grid gap-2 sm:grid-cols-2"
            role="radiogroup"
            aria-label="Cookie box size"
          >
            {presets.map((preset) => {
              const selected = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelectPreset(preset)}
                  className={cn(
                    "flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-colors",
                    selected
                      ? "border-primary bg-primary/8 shadow-2xs"
                      : "border-border bg-background hover:bg-secondary/60",
                  )}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="text-sm leading-snug font-semibold text-foreground">
                      {preset.name}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                        selected
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-foreground",
                      )}
                    >
                      {preset.capacity} pcs
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                    <span className="font-mono font-medium text-foreground/85 tabular-nums">
                      {formatCookieBoxPricingLabel(preset)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatCookieBoxRuleLabel(preset.maxPerFlavor)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Progress Bar */}
        <div className="space-y-2 rounded-xl border border-border bg-secondary/35 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isComplete ? (
                <CheckCircle2
                  className="size-4 text-status-healthy"
                  aria-hidden="true"
                />
              ) : (
                <Box className="size-4 text-primary" aria-hidden="true" />
              )}
              <span className="font-heading text-sm font-semibold text-foreground">
                2. Choose Cookies
              </span>
              <span className="rounded-full bg-card px-2 py-0.5 font-mono text-xs font-semibold text-foreground tabular-nums">
                {totalPicked} / {activePreset.capacity}
              </span>
            </div>

            {totalPicked > 0 ? (
              <button
                type="button"
                onClick={handleClearSelections}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-destructive"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                Reset
              </button>
            ) : null}
          </div>

          <div
            className="grid gap-1.5"
            style={{
              gridTemplateColumns: `repeat(${Math.min(activePreset.capacity, 12)}, minmax(0, 1fr))`,
            }}
            aria-hidden="true"
          >
            {Array.from({ length: activePreset.capacity }).map((_, index) => (
              <div
                key={index}
                className={cn(
                  "h-2 rounded-full transition-colors duration-150",
                  index < totalPicked
                    ? isComplete
                      ? "bg-status-healthy"
                      : "bg-primary"
                    : "bg-border",
                )}
              />
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            {isComplete
              ? "Box is full and ready to add to the order."
              : `Add ${remainingSlots} more ${remainingSlots === 1 ? "cookie" : "cookies"}${activePreset.maxPerFlavor !== null ? ` (up to ${activePreset.maxPerFlavor} per flavor)` : ""}.`}
          </p>
        </div>

        {/* Cookie Flavor List */}
        {orderedCookieProducts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
            No cookies are available in stock right now.
          </div>
        ) : (
          <ul className="space-y-2">
            {orderedCookieProducts.map((product) => {
              const qty = quantities[product.id] ?? 0;
              const alreadyReserved = reservedOutside.get(product.id) ?? 0;
              const stockLeft = Math.max(
                0,
                product.stockQuantity - alreadyReserved,
              );
              const maxAllowed = getMaxAllowedForProduct(product);
              const canIncrement = remainingSlots > 0 && qty < maxAllowed;
              const canQuickFill =
                remainingSlots > 1 &&
                qty < maxAllowed &&
                activePreset.maxPerFlavor === null;
              const outOfStock = stockLeft < boxMultiplier;
              const hitFlavorCap =
                activePreset.maxPerFlavor !== null &&
                qty >= activePreset.maxPerFlavor;

              return (
                <li
                  key={product.id}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors",
                    qty > 0
                      ? "border-primary/45 bg-primary/5"
                      : "border-border bg-card",
                    outOfStock && "opacity-55",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-foreground">
                        {product.name}
                      </p>
                      {hitFlavorCap ? (
                        <span className="shrink-0 rounded-full bg-accent/60 px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                          Limit reached
                        </span>
                      ) : null}
                    </div>
                    <p className="font-mono text-xs text-muted-foreground tabular-nums">
                      {formatMoney(product.priceCents)} each ·{" "}
                      <span
                        className={cn(
                          outOfStock
                            ? "font-semibold text-destructive"
                            : stockLeft <= product.lowStockThreshold
                              ? "font-medium text-status-warning"
                              : undefined,
                        )}
                      >
                        {outOfStock ? "Out of stock" : `${stockLeft} in stock`}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {canQuickFill ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fillRemainingWithFlavor(product)}
                        className="h-9 px-2.5 text-xs"
                        title={`Fill remaining slots with ${product.name}`}
                      >
                        Fill {Math.min(remainingSlots, maxAllowed - qty)}×
                      </Button>
                    ) : null}

                    <div className="inline-flex items-center rounded-lg border border-border bg-background">
                      <button
                        type="button"
                        disabled={qty <= 0}
                        onClick={() => decrementFlavor(product.id)}
                        aria-label={`Remove one ${product.name}`}
                        className="flex size-10 items-center justify-center text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Minus className="size-3.5" aria-hidden="true" />
                      </button>
                      <span className="min-w-8 text-center font-mono text-sm font-semibold text-foreground tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={!canIncrement}
                        onClick={() => incrementFlavor(product)}
                        aria-label={`Add one ${product.name}`}
                        className="flex size-10 items-center justify-center text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </DialogBody>

      {/* Pinned Box Total Summary (always visible without scrolling) */}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/45 px-4 py-2.5">
        <div>
          <p className="text-xs font-semibold text-foreground">Box Total</p>
          {savingsCents > 0 ? (
            <p className="font-mono text-xs font-medium text-status-healthy tabular-nums">
              Saves {formatMoney(savingsCents)} vs. buying singly
            </p>
          ) : activePreset.pricingMode === "fixed" ? (
            <p className="text-xs text-muted-foreground">
              Flat price for {activePreset.capacity} cookies
            </p>
          ) : activePreset.discountCents > 0 ? (
            <p className="font-mono text-xs text-muted-foreground tabular-nums">
              Includes {formatMoney(activePreset.discountCents)} box savings
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Based on selected cookie prices
            </p>
          )}
        </div>

        <span className="font-mono text-lg font-bold text-foreground tabular-nums">
          {totalPicked === 0 && activePreset.pricingMode !== "fixed"
            ? "—"
            : formatMoney(liveUnitPriceCents)}
        </span>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="h-11 w-full px-5 sm:flex-1"
        >
          Cancel
        </Button>
        <InteractiveHoverButton
          type="button"
          disabled={!isComplete}
          onClick={handleConfirm}
          icon={
            editingBox ? (
              <Check className="size-4" />
            ) : (
              <Box className="size-4" />
            )
          }
          className="h-11 w-full px-5 sm:flex-1"
        >
          {editingBox ? "Update Box" : "Add Box to Order"}
        </InteractiveHoverButton>
      </DialogFooter>
    </div>
  );
}

export function CookieBoxBuilderDialog({
  open,
  onOpenChange,
  presets,
  cookieProducts,
  allProducts,
  editingBox,
}: CookieBoxBuilderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {editingBox ? "Edit Cookie Box" : "Build Cookie Box"}
          </DialogTitle>
          <DialogDescription>
            Pick a box size, then choose the cookies to put inside.
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <CookieBoxBuilderBody
            key={editingBox?.cartBoxId ?? "new-box"}
            presets={presets}
            cookieProducts={cookieProducts}
            allProducts={allProducts}
            editingBox={editingBox}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
