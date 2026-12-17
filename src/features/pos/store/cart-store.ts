"use client";

import { create } from "zustand";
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

function generateIdempotencyKey(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `lc-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

interface CartState {
  items: CartItem[];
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
  paymentMethod: "cash",
  discountMode: "amount",
  discountCents: 0,
  orderType: "Walk-in",
  notes: "",
  idempotencyKey: generateIdempotencyKey(),

  addItem: (product) => {
    if (!product.isActive || product.stockQuantity <= 0) {
      return { added: false, reason: `${product.name} is out of stock` };
    }

    const currentItems = get().items;
    const existing = currentItems.find((item) => item.productId === product.id);

    if (existing) {
      if (existing.quantity >= product.stockQuantity) {
        return {
          added: false,
          reason: `Only ${product.stockQuantity} ${product.name} available`,
        };
      }

      set({
        items: currentItems.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
                maxStock: product.stockQuantity,
                unitPriceCents: product.priceCents,
              }
            : item,
        ),
        idempotencyKey: generateIdempotencyKey(),
      });
      return { added: true };
    }

    set({
      items: [
        ...currentItems,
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
      idempotencyKey: generateIdempotencyKey(),
    });
    return { added: true };
  },

  incrementItem: (productId) => {
    const existing = get().items.find((item) => item.productId === productId);
    if (!existing || existing.quantity >= existing.maxStock) {
      return false;
    }

    set((state) => ({
      items: state.items.map((item) =>
        item.productId === productId
          ? { ...item, quantity: item.quantity + 1 }
          : item,
      ),
      idempotencyKey: generateIdempotencyKey(),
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
      idempotencyKey: generateIdempotencyKey(),
    }));
  },

  setItemQuantity: (productId, quantity) => {
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      get().removeItem(productId);
      return;
    }

    set((state) => ({
      items: state.items.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(quantity, item.maxStock) }
          : item,
      ),
      idempotencyKey: generateIdempotencyKey(),
    }));
  },

  removeItem: (productId) => {
    set((state) => ({
      items: state.items.filter((item) => item.productId !== productId),
      idempotencyKey: generateIdempotencyKey(),
    }));
  },

  setPaymentMethod: (paymentMethod) =>
    set({ paymentMethod, idempotencyKey: generateIdempotencyKey() }),

  setDiscountMode: (discountMode) =>
    set({
      discountMode,
      discountCents: 0,
      idempotencyKey: generateIdempotencyKey(),
    }),

  setDiscountCents: (discountCents) =>
    set({
      discountCents: Math.max(0, Math.trunc(discountCents)),
      idempotencyKey: generateIdempotencyKey(),
    }),

  setOrderType: (orderType) => set({ orderType }),
  setNotes: (notes) => set({ notes }),

  syncCatalogStock: (products) => {
    const byId = new Map(products.map((p) => [p.id, p]));
    set((state) => {
      if (state.items.length === 0) return state;

      let changed = false;
      const nextItems: CartItem[] = [];

      for (const item of state.items) {
        const live = byId.get(item.productId);
        if (!live || !live.isActive || live.stockQuantity <= 0) {
          changed = true;
          continue;
        }
        const clampedQty = Math.min(item.quantity, live.stockQuantity);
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
        ? { items: nextItems, idempotencyKey: generateIdempotencyKey() }
        : state;
    });
  },

  clearCart: () =>
    set({
      items: [],
      paymentMethod: "cash",
      discountMode: "amount",
      discountCents: 0,
      orderType: "Walk-in",
      notes: "",
      idempotencyKey: generateIdempotencyKey(),
    }),
}));
