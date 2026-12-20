"use client";

import { create } from "zustand";
import { calculateCookieBoxUnitPriceCents } from "@/features/cookie-boxes/lib/pricing";
import type { CookieBoxPricingMode } from "@/features/cookie-boxes/schemas";
import type { CookieBoxItem } from "@/features/cookie-boxes/types";
import type { ProductItem } from "@/features/inventory/types";
import type {
  DiscountMode,
  OrderTypeOption,
  PaymentMethodOption,
} from "@/features/pos/schemas";

export interface CartItem {
  productId: number;
  sku: string;
  name: string;
  categoryName: string;
  unitPriceCents: number;
  quantity: number;
  maxStock: number;
}

export interface CartBoxFlavor {
  productId: number;
  sku: string;
  name: string;
  unitPriceCents: number;
  quantity: number;
}

export interface CartBoxItem {
  cartBoxId: string;
  cookieBoxId: number;
  boxName: string;
  capacity: number;
  pricingMode: CookieBoxPricingMode;
  fixedPriceCents: number;
  discountCents: number;
  maxPerFlavor: number | null;
  unitPriceCents: number;
  quantity: number;
  flavors: CartBoxFlavor[];
}

function generateUuid(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `lc-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function getBoxSignature(
  cookieBoxId: number,
  flavors: readonly { productId: number; quantity: number }[],
): string {
  const sorted = [...flavors]
    .filter((f) => f.quantity > 0)
    .sort((a, b) => a.productId - b.productId)
    .map((f) => `${f.productId}:${f.quantity}`)
    .join(",");
  return `${cookieBoxId}|${sorted}`;
}

/**
 * Computes total reserved pieces per productId across loose items and cookie boxes.
 */
export function computeReservedStockByProductId(
  items: readonly CartItem[],
  boxes: readonly CartBoxItem[],
  excludeCartBoxId?: string,
): Map<number, number> {
  const reserved = new Map<number, number>();

  for (const item of items) {
    reserved.set(
      item.productId,
      (reserved.get(item.productId) ?? 0) + item.quantity,
    );
  }

  for (const box of boxes) {
    if (excludeCartBoxId && box.cartBoxId === excludeCartBoxId) {
      continue;
    }
    for (const flavor of box.flavors) {
      reserved.set(
        flavor.productId,
        (reserved.get(flavor.productId) ?? 0) + flavor.quantity * box.quantity,
      );
    }
  }

  return reserved;
}

interface CartState {
  items: CartItem[];
  boxes: CartBoxItem[];
  paymentMethod: PaymentMethodOption;
  discountMode: DiscountMode;
  discountCents: number;
  orderType: OrderTypeOption;
  notes: string;
  idempotencyKey: string;

  addItem: (product: ProductItem) => { added: boolean; reason?: string };
  incrementItem: (productId: number) => boolean;
  decrementItem: (productId: number) => void;
  setItemQuantity: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;

  saveBox: (params: {
    preset: CookieBoxItem;
    flavors: CartBoxFlavor[];
    products: readonly ProductItem[];
    editingCartBoxId?: string;
  }) => { saved: boolean; reason?: string };
  incrementBox: (
    cartBoxId: string,
    products: readonly ProductItem[],
  ) => { updated: boolean; reason?: string };
  decrementBox: (cartBoxId: string) => void;
  removeBox: (cartBoxId: string) => void;

  setPaymentMethod: (method: PaymentMethodOption) => void;
  setDiscountMode: (mode: DiscountMode) => void;
  setDiscountCents: (cents: number) => void;
  setOrderType: (orderType: OrderTypeOption) => void;
  setNotes: (notes: string) => void;
  syncCatalogStock: (products: readonly ProductItem[]) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  boxes: [],
  paymentMethod: "cash",
  discountMode: "amount",
  discountCents: 0,
  orderType: "Walk-in",
  notes: "",
  idempotencyKey: generateUuid(),

  addItem: (product) => {
    if (!product.isActive || product.stockQuantity <= 0) {
      return { added: false, reason: `${product.name} is out of stock` };
    }

    const { items, boxes } = get();
    const reserved = computeReservedStockByProductId(items, boxes);
    const totalReserved = reserved.get(product.id) ?? 0;

    if (totalReserved >= product.stockQuantity) {
      return {
        added: false,
        reason: `Only ${product.stockQuantity} ${product.name} available`,
      };
    }

    const existing = items.find((item) => item.productId === product.id);
    if (existing) {
      set({
        items: items.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
                maxStock: product.stockQuantity,
                unitPriceCents: product.priceCents,
              }
            : item,
        ),
        idempotencyKey: generateUuid(),
      });
      return { added: true };
    }

    set({
      items: [
        ...items,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          categoryName: product.categoryName,
          unitPriceCents: product.priceCents,
          quantity: 1,
          maxStock: product.stockQuantity,
        },
      ],
      idempotencyKey: generateUuid(),
    });
    return { added: true };
  },

  incrementItem: (productId) => {
    const { items, boxes } = get();
    const existing = items.find((item) => item.productId === productId);
    if (!existing) return false;

    const reserved = computeReservedStockByProductId(items, boxes);
    const totalReserved = reserved.get(productId) ?? 0;
    if (totalReserved >= existing.maxStock) {
      return false;
    }

    set((state) => ({
      items: state.items.map((item) =>
        item.productId === productId
          ? { ...item, quantity: item.quantity + 1 }
          : item,
      ),
      idempotencyKey: generateUuid(),
    }));
    return true;
  },

  decrementItem: (productId) => {
    set((state) => ({
      items: state.items
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity - 1 }
            : item,
        )
        .filter((item) => item.quantity > 0),
      idempotencyKey: generateUuid(),
    }));
  },

  setItemQuantity: (productId, quantity) => {
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      get().removeItem(productId);
      return;
    }

    const { items, boxes } = get();
    const existing = items.find((item) => item.productId === productId);
    if (!existing) return;

    const reservedInBoxes = boxes.reduce((sum, box) => {
      const match = box.flavors.find((f) => f.productId === productId);
      return sum + (match ? match.quantity * box.quantity : 0);
    }, 0);
    const maxAllowedLoose = Math.max(0, existing.maxStock - reservedInBoxes);

    set((state) => ({
      items: state.items.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(quantity, maxAllowedLoose) }
          : item,
      ),
      idempotencyKey: generateUuid(),
    }));
  },

  removeItem: (productId) => {
    set((state) => ({
      items: state.items.filter((item) => item.productId !== productId),
      idempotencyKey: generateUuid(),
    }));
  },

  saveBox: ({ preset, flavors, products, editingCartBoxId }) => {
    const cleanedFlavors = flavors
      .filter((f) => f.quantity > 0)
      .sort((a, b) => a.productId - b.productId);

    const totalPicked = cleanedFlavors.reduce((sum, f) => sum + f.quantity, 0);
    if (totalPicked !== preset.capacity) {
      return {
        saved: false,
        reason: `Pick exactly ${preset.capacity} cookies for ${preset.name}`,
      };
    }

    const { items, boxes } = get();
    const editingExisting = editingCartBoxId
      ? boxes.find((b) => b.cartBoxId === editingCartBoxId)
      : undefined;
    const boxQuantity = editingExisting?.quantity ?? 1;

    const reserved = computeReservedStockByProductId(
      items,
      boxes,
      editingCartBoxId,
    );
    const productById = new Map(products.map((p) => [p.id, p]));

    for (const flavor of cleanedFlavors) {
      const live = productById.get(flavor.productId);
      if (!live || !live.isActive) {
        return {
          saved: false,
          reason: `${flavor.name} is currently unavailable`,
        };
      }
      const alreadyReserved = reserved.get(flavor.productId) ?? 0;
      const needed = flavor.quantity * boxQuantity;
      if (alreadyReserved + needed > live.stockQuantity) {
        return {
          saved: false,
          reason: `Only ${live.stockQuantity} ${live.name} available`,
        };
      }
    }

    const unitPriceCents = calculateCookieBoxUnitPriceCents(
      preset,
      cleanedFlavors,
    );

    if (editingExisting) {
      set({
        boxes: boxes.map((box) =>
          box.cartBoxId === editingExisting.cartBoxId
            ? {
                ...box,
                cookieBoxId: preset.id,
                boxName: preset.name,
                capacity: preset.capacity,
                pricingMode: preset.pricingMode,
                fixedPriceCents: preset.fixedPriceCents,
                discountCents: preset.discountCents,
                maxPerFlavor: preset.maxPerFlavor,
                unitPriceCents,
                flavors: cleanedFlavors,
              }
            : box,
        ),
        idempotencyKey: generateUuid(),
      });
      return { saved: true };
    }

    // Merge identical boxes automatically if the same preset + flavor mix is already in cart.
    const nextSignature = getBoxSignature(preset.id, cleanedFlavors);
    const matchingBox = boxes.find(
      (box) => getBoxSignature(box.cookieBoxId, box.flavors) === nextSignature,
    );

    if (matchingBox) {
      set({
        boxes: boxes.map((box) =>
          box.cartBoxId === matchingBox.cartBoxId
            ? { ...box, quantity: box.quantity + 1, unitPriceCents }
            : box,
        ),
        idempotencyKey: generateUuid(),
      });
      return { saved: true };
    }

    set({
      boxes: [
        ...boxes,
        {
          cartBoxId: generateUuid(),
          cookieBoxId: preset.id,
          boxName: preset.name,
          capacity: preset.capacity,
          pricingMode: preset.pricingMode,
          fixedPriceCents: preset.fixedPriceCents,
          discountCents: preset.discountCents,
          maxPerFlavor: preset.maxPerFlavor,
          unitPriceCents,
          quantity: 1,
          flavors: cleanedFlavors,
        },
      ],
      idempotencyKey: generateUuid(),
    });
    return { saved: true };
  },

  incrementBox: (cartBoxId, products) => {
    const { items, boxes } = get();
    const target = boxes.find((box) => box.cartBoxId === cartBoxId);
    if (!target) {
      return { updated: false };
    }

    const reserved = computeReservedStockByProductId(items, boxes);
    const productById = new Map(products.map((p) => [p.id, p]));

    for (const flavor of target.flavors) {
      const live = productById.get(flavor.productId);
      if (!live || !live.isActive) {
        return {
          updated: false,
          reason: `${flavor.name} is no longer available`,
        };
      }
      const totalReserved = reserved.get(flavor.productId) ?? 0;
      if (totalReserved + flavor.quantity > live.stockQuantity) {
        return {
          updated: false,
          reason: `Only ${live.stockQuantity} ${live.name} available`,
        };
      }
    }

    set({
      boxes: boxes.map((box) =>
        box.cartBoxId === cartBoxId
          ? { ...box, quantity: box.quantity + 1 }
          : box,
      ),
      idempotencyKey: generateUuid(),
    });
    return { updated: true };
  },

  decrementBox: (cartBoxId) => {
    set((state) => ({
      boxes: state.boxes
        .map((box) =>
          box.cartBoxId === cartBoxId
            ? { ...box, quantity: box.quantity - 1 }
            : box,
        )
        .filter((box) => box.quantity > 0),
      idempotencyKey: generateUuid(),
    }));
  },

  removeBox: (cartBoxId) => {
    set((state) => ({
      boxes: state.boxes.filter((box) => box.cartBoxId !== cartBoxId),
      idempotencyKey: generateUuid(),
    }));
  },

  setPaymentMethod: (paymentMethod) =>
    set({ paymentMethod, idempotencyKey: generateUuid() }),

  setDiscountMode: (discountMode) =>
    set({
      discountMode,
      discountCents: 0,
      idempotencyKey: generateUuid(),
    }),

  setDiscountCents: (discountCents) =>
    set({
      discountCents: Math.max(0, Math.trunc(discountCents)),
      idempotencyKey: generateUuid(),
    }),

  setOrderType: (orderType) => set({ orderType }),
  setNotes: (notes) => set({ notes }),

  syncCatalogStock: (products) => {
    const byId = new Map(products.map((p) => [p.id, p]));
    set((state) => {
      if (state.items.length === 0 && state.boxes.length === 0) return state;

      let changed = false;
      const usedStock = new Map<number, number>();
      const nextBoxes: CartBoxItem[] = [];

      // Validate boxes first against live catalog stock
      for (const box of state.boxes) {
        let maxBoxesAllowed = box.quantity;
        let boxValid = true;
        const updatedFlavors: CartBoxFlavor[] = [];

        for (const flavor of box.flavors) {
          const live = byId.get(flavor.productId);
          if (!live || !live.isActive || live.stockQuantity <= 0) {
            boxValid = false;
            break;
          }
          const alreadyUsed = usedStock.get(flavor.productId) ?? 0;
          const remaining = Math.max(0, live.stockQuantity - alreadyUsed);
          const possibleBoxes = Math.floor(remaining / flavor.quantity);
          maxBoxesAllowed = Math.min(maxBoxesAllowed, possibleBoxes);

          if (live.priceCents !== flavor.unitPriceCents) {
            changed = true;
          }
          updatedFlavors.push({
            ...flavor,
            name: live.name,
            unitPriceCents: live.priceCents,
          });
        }

        if (!boxValid || maxBoxesAllowed <= 0) {
          changed = true;
          continue;
        }

        if (maxBoxesAllowed !== box.quantity) {
          changed = true;
        }

        const nextUnitPrice = calculateCookieBoxUnitPriceCents(
          box,
          updatedFlavors,
        );
        if (nextUnitPrice !== box.unitPriceCents) {
          changed = true;
        }

        for (const flavor of updatedFlavors) {
          usedStock.set(
            flavor.productId,
            (usedStock.get(flavor.productId) ?? 0) +
              flavor.quantity * maxBoxesAllowed,
          );
        }

        nextBoxes.push({
          ...box,
          quantity: maxBoxesAllowed,
          unitPriceCents: nextUnitPrice,
          flavors: updatedFlavors,
        });
      }

      // Then clamp loose items against remaining available stock
      const nextItems: CartItem[] = [];
      for (const item of state.items) {
        const live = byId.get(item.productId);
        if (!live || !live.isActive || live.stockQuantity <= 0) {
          changed = true;
          continue;
        }
        const alreadyUsed = usedStock.get(item.productId) ?? 0;
        const remaining = Math.max(0, live.stockQuantity - alreadyUsed);
        const clampedQty = Math.min(item.quantity, remaining);

        if (clampedQty <= 0) {
          changed = true;
          continue;
        }

        usedStock.set(item.productId, alreadyUsed + clampedQty);

        if (
          clampedQty !== item.quantity ||
          live.stockQuantity !== item.maxStock ||
          live.priceCents !== item.unitPriceCents
        ) {
          changed = true;
          nextItems.push({
            ...item,
            quantity: clampedQty,
            maxStock: live.stockQuantity,
            unitPriceCents: live.priceCents,
          });
        } else {
          nextItems.push(item);
        }
      }

      return changed
        ? {
            items: nextItems,
            boxes: nextBoxes,
            idempotencyKey: generateUuid(),
          }
        : state;
    });
  },

  clearCart: () =>
    set({
      items: [],
      boxes: [],
      paymentMethod: "cash",
      discountMode: "amount",
      discountCents: 0,
      orderType: "Walk-in",
      notes: "",
      idempotencyKey: generateUuid(),
    }),
}));
