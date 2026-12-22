"use client";

import { useMemo, useState } from "react";
import {
  Banknote,
  Box,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import {
  calculateCookieBoxUnitPriceCents,
  formatCookieBoxRuleLabel,
} from "@/features/cookie-boxes/lib/pricing";
import { useActiveCookieBoxes } from "@/features/cookie-boxes/hooks/use-cookie-boxes";
import type { CookieBoxItem } from "@/features/cookie-boxes/types";
import { useCategories } from "@/features/inventory/hooks/use-inventory";
import type { CategoryOption, ProductItem } from "@/features/inventory/types";
import { usePosProducts } from "@/features/pos/hooks/use-pos";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatMoney,
  fromMinorUnits,
  parseMajorToMinorUnits,
} from "@/lib/money";
import { cn } from "@/lib/utils";
import type {
  DeliveryPaymentMethod,
  ScheduleOrderBoxDraft,
  ScheduleOrderItemDraft,
  ScheduleOrderPayload,
} from "@/server/db/schema/schedules";

const EMPTY_PRODUCTS: ProductItem[] = [];
const EMPTY_CATEGORIES: CategoryOption[] = [];
const EMPTY_BOXES: CookieBoxItem[] = [];

const PAYMENT_OPTIONS: readonly {
  value: DeliveryPaymentMethod;
  label: string;
  icon: typeof Banknote;
}[] = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "gcash", label: "GCash", icon: Smartphone },
];

export function computeDeliveryOrderTotalCents(
  items: readonly ScheduleOrderItemDraft[],
  boxes: readonly ScheduleOrderBoxDraft[],
  discountCents: number,
): { subtotalCents: number; totalCents: number } {
  let subtotalCents = 0;
  for (const item of items) {
    subtotalCents += item.unitPriceCents * item.quantity;
  }
  for (const box of boxes) {
    subtotalCents += box.unitPriceCents * box.quantity;
  }
  const safeDiscount = Math.min(Math.max(0, discountCents), subtotalCents);
  return {
    subtotalCents,
    totalCents: subtotalCents - safeDiscount,
  };
}

interface DeliveryOrderSectionProps {
  value: ScheduleOrderPayload | null;
  onChange: (next: ScheduleOrderPayload | null) => void;
  lockedReceiptNumber?: string | null;
  lockedTotalCents?: number | null;
}

export function DeliveryOrderSection({
  value,
  onChange,
  lockedReceiptNumber,
  lockedTotalCents,
}: DeliveryOrderSectionProps) {
  const productsQuery = usePosProducts();
  const categoriesQuery = useCategories();
  const cookieBoxesQuery = useActiveCookieBoxes();

  const products = productsQuery.data?.items ?? EMPTY_PRODUCTS;
  const categories = categoriesQuery.data ?? EMPTY_CATEGORIES;
  const boxPresets = cookieBoxesQuery.data?.items ?? EMPTY_BOXES;

  const cookieCategory = useMemo(
    () => categories.find((c) => c.slug === "cookies") ?? null,
    [categories],
  );
  const cookieProducts = useMemo(() => {
    if (!cookieCategory) return EMPTY_PRODUCTS;
    return products.filter(
      (p) => p.isActive && p.categoryId === cookieCategory.id,
    );
  }, [products, cookieCategory]);

  const [boxBuilderOpen, setBoxBuilderOpen] = useState(false);
  const [selectedPresetId, setSelectedPresetId] = useState<string>("");
  const [flavorQuantities, setFlavorQuantities] = useState<
    Record<number, number>
  >({});
  const [discountText, setDiscountText] = useState<string>(() =>
    value && value.discountCents > 0
      ? fromMinorUnits(value.discountCents).toFixed(2)
      : "",
  );

  const items = value?.items ?? [];
  const boxes = value?.boxes ?? [];
  const paymentMethod: DeliveryPaymentMethod = value?.paymentMethod ?? "gcash";
  const discountCents = value?.discountCents ?? 0;

  const { subtotalCents, totalCents } = computeDeliveryOrderTotalCents(
    items,
    boxes,
    discountCents,
  );

  function emit(
    nextItems: ScheduleOrderItemDraft[],
    nextBoxes: ScheduleOrderBoxDraft[],
    nextPayment: DeliveryPaymentMethod,
    nextDiscountCents: number,
  ) {
    if (nextItems.length === 0 && nextBoxes.length === 0) {
      onChange(null);
      return;
    }
    const { subtotalCents: nextSubtotal, totalCents: nextTotal } =
      computeDeliveryOrderTotalCents(nextItems, nextBoxes, nextDiscountCents);
    onChange({
      paymentMethod: nextPayment,
      discountCents: Math.min(Math.max(0, nextDiscountCents), nextSubtotal),
      estimatedTotalCents: nextTotal,
      items: nextItems,
      boxes: nextBoxes,
    });
  }

  function handleSelectLooseProduct(productIdStr: string | null) {
    if (!productIdStr) return;
    const product = products.find((p) => String(p.id) === productIdStr);
    if (!product) return;

    const existingIndex = items.findIndex((i) => i.productId === product.id);
    const nextItems =
      existingIndex >= 0
        ? items.map((item, idx) =>
            idx === existingIndex
              ? { ...item, quantity: Math.min(999, item.quantity + 1) }
              : item,
          )
        : [
            ...items,
            {
              productId: product.id,
              productName: product.name,
              unitPriceCents: product.priceCents,
              quantity: 1,
            },
          ];

    emit(nextItems, boxes, paymentMethod, discountCents);
  }

  function handleUpdateItemQty(productId: number, delta: number) {
    const nextItems = items
      .map((item) =>
        item.productId === productId
          ? { ...item, quantity: item.quantity + delta }
          : item,
      )
      .filter((item) => item.quantity > 0);
    emit(nextItems, boxes, paymentMethod, discountCents);
  }

  function handleRemoveItem(productId: number) {
    emit(
      items.filter((i) => i.productId !== productId),
      boxes,
      paymentMethod,
      discountCents,
    );
  }

  // Inline Cookie Box Builder state
  const activePreset = useMemo(
    () =>
      boxPresets.find((b) => String(b.id) === selectedPresetId) ??
      boxPresets[0] ??
      null,
    [boxPresets, selectedPresetId],
  );

  const selectedFlavorTotal = useMemo(
    () =>
      Object.values(flavorQuantities).reduce((sum, qty) => sum + (qty || 0), 0),
    [flavorQuantities],
  );

  const activeBoxUnitPriceCents = useMemo(() => {
    if (!activePreset) return 0;
    const flavorPrices = cookieProducts
      .map((p) => ({
        productId: p.id,
        unitPriceCents: p.priceCents,
        quantity: flavorQuantities[p.id] ?? 0,
      }))
      .filter((f) => f.quantity > 0);
    if (flavorPrices.length === 0) return activePreset.fixedPriceCents;
    return calculateCookieBoxUnitPriceCents(activePreset, flavorPrices);
  }, [activePreset, cookieProducts, flavorQuantities]);

  function handleAdjustFlavor(productId: number, delta: number) {
    if (!activePreset) return;
    const current = flavorQuantities[productId] ?? 0;
    const next = current + delta;
    if (next < 0) return;
    if (delta > 0 && selectedFlavorTotal >= activePreset.capacity) return;
    if (
      delta > 0 &&
      activePreset.maxPerFlavor !== null &&
      next > activePreset.maxPerFlavor
    ) {
      return;
    }
    setFlavorQuantities((prev) => {
      const updated = { ...prev };
      if (next === 0) {
        delete updated[productId];
      } else {
        updated[productId] = next;
      }
      return updated;
    });
  }

  function handleAddBuiltBox() {
    if (!activePreset || selectedFlavorTotal !== activePreset.capacity) return;

    const flavors = cookieProducts
      .map((p) => ({
        productId: p.id,
        productName: p.name,
        quantity: flavorQuantities[p.id] ?? 0,
      }))
      .filter((f) => f.quantity > 0);

    if (flavors.length === 0) return;

    const newBox: ScheduleOrderBoxDraft = {
      cookieBoxId: activePreset.id,
      boxName: activePreset.name,
      capacity: activePreset.capacity,
      quantity: 1,
      unitPriceCents: activeBoxUnitPriceCents,
      flavors,
    };

    emit(items, [...boxes, newBox], paymentMethod, discountCents);
    setFlavorQuantities({});
    setBoxBuilderOpen(false);
  }

  function handleUpdateBoxQty(index: number, delta: number) {
    const nextBoxes = boxes
      .map((box, idx) =>
        idx === index ? { ...box, quantity: box.quantity + delta } : box,
      )
      .filter((box) => box.quantity > 0);
    emit(items, nextBoxes, paymentMethod, discountCents);
  }

  function handleRemoveBox(index: number) {
    emit(
      items,
      boxes.filter((_, idx) => idx !== index),
      paymentMethod,
      discountCents,
    );
  }

  function handleDiscountChange(raw: string) {
    const cleaned = raw.replace(/[^0-9.]/g, "");
    setDiscountText(cleaned);
    const parsed = cleaned === "" ? 0 : (parseMajorToMinorUnits(cleaned) ?? 0);
    emit(items, boxes, paymentMethod, parsed);
  }

  if (lockedReceiptNumber) {
    return (
      <div className="space-y-1.5 rounded-xl border border-status-healthy/30 bg-status-healthy/8 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-status-healthy">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>Sale already recorded</span>
          </div>
          <Badge className="bg-status-healthy/15 font-mono text-xs text-status-healthy hover:bg-status-healthy/15">
            {lockedReceiptNumber}
            {lockedTotalCents !== null && lockedTotalCents !== undefined
              ? ` · ${formatMoney(lockedTotalCents)}`
              : ""}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Stock and sales were already updated. You can still change the date,
          address, or notes above.
        </p>
      </div>
    );
  }

  const canBuildBoxes = boxPresets.length > 0 && cookieProducts.length > 0;
  const hasAnyOrderLines = items.length > 0 || boxes.length > 0;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-background/60 p-3.5">
      <div className="space-y-0.5">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <ShoppingBag className="size-4 text-primary" aria-hidden="true" />
          Items to Deliver (Optional)
        </p>
        <p className="text-xs text-muted-foreground">
          Add cookies or boxes here. Clicking <strong>Done</strong> will update
          your stock and sales automatically.
        </p>
      </div>

      {/* 1-Click Item Picker + Cookie Box Trigger */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value="" onValueChange={handleSelectLooseProduct}>
          <SelectTrigger
            aria-label="Add a product to this delivery"
            className="h-9 min-w-0 flex-1 bg-card text-xs"
          >
            <SelectValue>+ Add an item...</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {products.length === 0 ? (
              <div className="px-2.5 py-2 text-xs text-muted-foreground">
                No active products in Inventory yet.
              </div>
            ) : (
              products.map((product) => (
                <SelectItem key={product.id} value={String(product.id)}>
                  {product.name} · {formatMoney(product.priceCents)} (
                  {product.stockQuantity} left)
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>

        {canBuildBoxes && !boxBuilderOpen ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setBoxBuilderOpen(true);
              setFlavorQuantities({});
              if (!selectedPresetId && boxPresets[0]) {
                setSelectedPresetId(String(boxPresets[0].id));
              }
            }}
            className="h-9 shrink-0 gap-1.5 bg-card px-3 text-xs font-medium"
          >
            <Box className="size-3.5 text-primary" aria-hidden="true" />+ Cookie
            Box
          </Button>
        ) : null}
      </div>

      {/* Inline Cookie Box Builder */}
      {boxBuilderOpen && activePreset ? (
        <div className="space-y-3 rounded-lg border border-primary/25 bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-foreground">
              Build a Cookie Box
            </p>
            <button
              type="button"
              onClick={() => setBoxBuilderOpen(false)}
              aria-label="Close cookie box builder"
              className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              1. Choose box size
            </p>
            <div className="flex flex-wrap gap-1.5">
              {boxPresets.map((preset) => {
                const active = preset.id === activePreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedPresetId(String(preset.id));
                      setFlavorQuantities({});
                    }}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:bg-secondary",
                    )}
                  >
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                2. Pick flavors ({formatCookieBoxRuleLabel(activePreset.maxPerFlavor)})
              </span>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {selectedFlavorTotal} / {activePreset.capacity}
              </span>
            </div>

            <div className="grid gap-1.5 sm:grid-cols-2">
              {cookieProducts.map((cookie) => {
                const qty = flavorQuantities[cookie.id] ?? 0;
                const atCap = selectedFlavorTotal >= activePreset.capacity;
                const atFlavorCap =
                  activePreset.maxPerFlavor !== null &&
                  qty >= activePreset.maxPerFlavor;
                return (
                  <div
                    key={cookie.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border/80 bg-background/60 px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {cookie.name}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        {cookie.stockQuantity} left
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        disabled={qty === 0}
                        onClick={() => handleAdjustFlavor(cookie.id, -1)}
                        aria-label={`Remove one ${cookie.name}`}
                        className="size-6 bg-card"
                      >
                        <Minus className="size-3" />
                      </Button>
                      <span className="w-5 text-center font-mono text-xs font-semibold tabular-nums">
                        {qty}
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        disabled={atCap || atFlavorCap}
                        onClick={() => handleAdjustFlavor(cookie.id, 1)}
                        aria-label={`Add one ${cookie.name}`}
                        className="size-6 bg-card"
                      >
                        <Plus className="size-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2">
            <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
              Box Price: {formatMoney(activeBoxUnitPriceCents)}
            </span>
            <Button
              type="button"
              size="sm"
              disabled={selectedFlavorTotal !== activePreset.capacity}
              onClick={handleAddBuiltBox}
              className="h-8 gap-1.5 bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              <Plus className="size-3.5" />
              Add Box
            </Button>
          </div>
        </div>
      ) : null}

      {/* Attached Order Lines */}
      {hasAnyOrderLines ? (
        <div className="space-y-3 border-t border-border/80 pt-3">
          <ul className="space-y-1.5">
            {boxes.map((box, index) => (
              <li
                key={`box-${box.cookieBoxId}-${index}`}
                className="flex items-start justify-between gap-2 rounded-lg border border-border/80 bg-card px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">
                    {box.boxName}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {box.flavors
                      .map((f) => `${f.quantity}× ${f.productName}`)
                      .join(", ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => handleUpdateBoxQty(index, -1)}
                    aria-label={`Decrease quantity for ${box.boxName}`}
                    className="size-6"
                  >
                    <Minus className="size-3" />
                  </Button>
                  <span className="w-5 text-center font-mono text-xs font-semibold tabular-nums">
                    {box.quantity}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => handleUpdateBoxQty(index, 1)}
                    aria-label={`Increase quantity for ${box.boxName}`}
                    className="size-6"
                  >
                    <Plus className="size-3" />
                  </Button>
                  <span className="w-16 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                    {formatMoney(box.unitPriceCents * box.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveBox(index)}
                    aria-label={`Remove ${box.boxName}`}
                    className="p-0.5 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}

            {items.map((item) => (
              <li
                key={`item-${item.productId}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-card px-3 py-2"
              >
                <span className="min-w-0 truncate text-xs font-medium text-foreground">
                  {item.productName}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => handleUpdateItemQty(item.productId, -1)}
                    aria-label={`Decrease quantity for ${item.productName}`}
                    className="size-6"
                  >
                    <Minus className="size-3" />
                  </Button>
                  <span className="w-5 text-center font-mono text-xs font-semibold tabular-nums">
                    {item.quantity}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => handleUpdateItemQty(item.productId, 1)}
                    aria-label={`Increase quantity for ${item.productName}`}
                    className="size-6"
                  >
                    <Plus className="size-3" />
                  </Button>
                  <span className="w-16 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                    {formatMoney(item.unitPriceCents * item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.productId)}
                    aria-label={`Remove ${item.productName}`}
                    className="p-0.5 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* Payment Method & Optional Discount */}
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_130px]">
            <div className="space-y-1">
              <Label className="text-xs">Paid Via</Label>
              <div
                className="grid grid-cols-2 gap-1.5"
                role="radiogroup"
                aria-label="Delivery payment method"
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
                      onClick={() =>
                        emit(items, boxes, option.value, discountCents)
                      }
                      className={cn(
                        "flex h-9 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors",
                        active
                          ? "border-primary bg-primary/10 font-semibold text-primary"
                          : "border-border bg-card text-foreground hover:bg-secondary",
                      )}
                    >
                      <Icon className="size-3.5" aria-hidden="true" />
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="delivery-discount" className="text-xs">
                Discount (Optional)
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 font-mono text-xs text-muted-foreground">
                  ₱
                </span>
                <Input
                  id="delivery-discount"
                  type="text"
                  inputMode="decimal"
                  value={discountText}
                  onChange={(e) => handleDiscountChange(e.target.value)}
                  placeholder="0.00"
                  className="h-9 bg-card pl-6 font-mono text-xs tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border/70 pt-2 text-xs">
            <span className="text-muted-foreground">
              {discountCents > 0
                ? `Subtotal ${formatMoney(subtotalCents)} − ${formatMoney(Math.min(discountCents, subtotalCents))} discount`
                : "Order Total"}
            </span>
            <span className="font-mono text-sm font-bold text-foreground tabular-nums">
              {formatMoney(totalCents)}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
