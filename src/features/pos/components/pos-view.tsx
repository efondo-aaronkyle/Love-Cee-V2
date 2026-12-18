"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Store } from "lucide-react";
import { toast } from "sonner";
import {
  AnimatedContent,
  PAGE_ENTRANCE_PROPS,
} from "@/components/reactbits/animated-content";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { ProductCardSkeleton } from "@/components/shared/skeleton-patterns";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories } from "@/features/inventory/hooks/use-inventory";
import type { ProductItem } from "@/features/inventory/types";
import { usePosProducts } from "@/features/pos/hooks/use-pos";
import { useCartStore } from "@/features/pos/store/cart-store";
import type { ReceiptOrder } from "@/features/pos/types";
import { cn } from "@/lib/utils";
import { CartPanel } from "./cart-panel";
import { CheckoutDialog } from "./checkout-dialog";
import { ProductCard } from "./product-card";
import { ReceiptDialog } from "./receipt-dialog";

const EMPTY_PRODUCTS: ProductItem[] = [];

export function PosView() {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptOrder | null>(null);

  const productsQuery = usePosProducts();
  const categoriesQuery = useCategories();

  const cartItems = useCartStore((state) => state.items);
  const addItem = useCartStore((state) => state.addItem);
  const syncCatalogStock = useCartStore((state) => state.syncCatalogStock);

  const products = productsQuery.data?.items ?? EMPTY_PRODUCTS;
  const categories = categoriesQuery.data ?? [];

  // Keep cart quantities synced when catalog stock refreshes after checkout or restock.
  useEffect(() => {
    if (products.length > 0) {
      syncCatalogStock(products);
    }
  }, [products, syncCatalogStock]);

  // Counter keyboard shortcuts: `/` focuses search, `F9` or `Ctrl+Enter` opens checkout.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (event.key === "/" && !isTyping && !checkoutOpen && !activeReceipt) {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (
        (event.key === "F9" || (event.ctrlKey && event.key === "Enter")) &&
        !checkoutOpen &&
        !activeReceipt &&
        useCartStore.getState().items.length > 0
      ) {
        event.preventDefault();
        setCheckoutOpen(true);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [checkoutOpen, activeReceipt]);

  const cartQtyByProductId = useMemo(
    () => new Map(cartItems.map((item) => [item.productId, item.quantity])),
    [cartItems],
  );

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      if (
        selectedCategoryId !== "all" &&
        String(product.categoryId) !== selectedCategoryId
      ) {
        return false;
      }
      if (!query) return true;
      return (
        product.name.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query)
      );
    });
  }, [products, search, selectedCategoryId]);

  function handleSelectProduct(product: ProductItem) {
    const result = addItem(product);
    if (!result.added && result.reason) {
      toast.warning(result.reason);
    }
  }

  return (
    <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-5">
      <div className="no-print">
        <PageHeader
          title="Point of Sale"
          description="Select cookies, cheesecakes, or puddings for counter checkout. Press / to search or F9 to checkout."
        />
      </div>

      <div className="no-print grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_370px]">
        {/* Left: Search, Category Pills & Product Grid */}
        <section aria-label="Cookie shop menu" className="space-y-4">
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                ref={searchInputRef}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search cookies, cheesecakes, puddings, or SKU… (/)"
                aria-label="Search POS menu"
                className="h-11 bg-card pl-10 text-sm"
              />
            </div>

            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="Menu categories"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategoryId === "all"}
                onClick={() => setSelectedCategoryId("all")}
                className={cn(
                  "min-h-10 rounded-full border px-4 text-sm font-medium transition-colors",
                  selectedCategoryId === "all"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-secondary",
                )}
              >
                All Items
              </button>
              {categoriesQuery.isLoading
                ? Array.from({ length: 4 }).map((_, idx) => (
                    <Skeleton
                      key={idx}
                      className="h-10 w-24 rounded-full"
                    />
                  ))
                : categories.map((category) => {
                    const active = selectedCategoryId === String(category.id);
                    return (
                      <button
                        key={category.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() =>
                          setSelectedCategoryId(String(category.id))
                        }
                        className={cn(
                          "min-h-10 rounded-full border px-4 text-sm font-medium transition-colors",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:bg-secondary",
                        )}
                      >
                        {category.name}
                      </button>
                    );
                  })}
            </div>
          </div>

          {productsQuery.isError ? (
            <ErrorState
              message={
                productsQuery.error instanceof Error
                  ? productsQuery.error.message
                  : "Unable to load POS menu."
              }
              onRetry={() => productsQuery.refetch()}
            />
          ) : productsQuery.isLoading ? (
            <div
              aria-busy="true"
              className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
            >
              {Array.from({ length: 6 }).map((_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-border bg-card">
              <EmptyState
                title="No menu items found"
                description="Try clearing your search filter or switching categories."
                icon={<Store className="size-4" />}
              />
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  quantityInCart={cartQtyByProductId.get(product.id) ?? 0}
                  onSelect={handleSelectProduct}
                />
              ))}
            </div>
          )}
        </section>

        {/* Right: Isolated Zustand Cart Summary */}
        <CartPanel onOpenCheckout={() => setCheckoutOpen(true)} />
      </div>

      <CheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        onCheckoutComplete={(receipt) => setActiveReceipt(receipt)}
      />

      <ReceiptDialog
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />
    </AnimatedContent>
  );
}
