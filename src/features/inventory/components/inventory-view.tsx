"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Boxes,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Tags,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { NumberTicker } from "@/components/magicui/number-ticker";
import {
  AnimatedContent,
  PAGE_ENTRANCE_PROPS,
} from "@/components/reactbits/animated-content";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  DataTable,
  type DataTableColumnDef,
} from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionGate } from "@/components/shared/permission-gate";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { trackEntityView } from "@/features/audit-logs/lib/track-view";
import {
  useArchiveProduct,
  useCategories,
  useProducts,
} from "@/features/inventory/hooks/use-inventory";
import type { ProductStatusFilter } from "@/features/inventory/schemas";
import type { ProductItem } from "@/features/inventory/types";
import { ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import {
  PERMISSIONS,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import { AdjustStockDialog } from "./adjust-stock-dialog";
import { CategoryManagerDialog } from "./category-manager-dialog";
import { ProductFormDialog } from "./product-form-dialog";
import { SkuFormatHint } from "./sku-format-hint";

const STATUS_FILTER_OPTIONS: readonly {
  value: ProductStatusFilter;
  label: string;
}[] = [
  { value: "active", label: "Active Menu" },
  { value: "low_stock", label: "Low Stock" },
  { value: "out_of_stock", label: "Out of Stock" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All Products" },
];

const EMPTY_PRODUCTS: ProductItem[] = [];
const EMPTY_CATEGORIES: never[] = [];

interface InventoryViewProps {
  permissions: readonly PermissionKey[];
}

export function InventoryView({ permissions }: InventoryViewProps) {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [status, setStatus] = useState<ProductStatusFilter>("active");

  const [formOpen, setFormOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [adjustingProduct, setAdjustingProduct] = useState<ProductItem | null>(
    null,
  );
  const [archivingProduct, setArchivingProduct] = useState<ProductItem | null>(
    null,
  );

  const canCreate = hasPermission(permissions, PERMISSIONS.PRODUCTS_CREATE);
  const canUpdate = hasPermission(permissions, PERMISSIONS.PRODUCTS_UPDATE);
  const canAdjustStock = hasPermission(
    permissions,
    PERMISSIONS.PRODUCTS_ADJUST_STOCK,
  );
  const canDelete = hasPermission(permissions, PERMISSIONS.PRODUCTS_DELETE);

  const categoriesQuery = useCategories();
  const productsQuery = useProducts({ search, categoryId, status });
  const archiveMutation = useArchiveProduct();

  const categories = categoriesQuery.data ?? EMPTY_CATEGORIES;
  const items = productsQuery.data?.items ?? EMPTY_PRODUCTS;
  const summary = productsQuery.data?.summary;

  function openCreateDialog() {
    setEditingProduct(null);
    setFormOpen(true);
  }

  function openEditDialog(product: ProductItem) {
    trackEntityView("product", product.id);
    setEditingProduct(product);
    setFormOpen(true);
  }

  async function handleConfirmArchive() {
    if (!archivingProduct) return;
    try {
      await archiveMutation.mutateAsync(archivingProduct.id);
      toast.success(`Archived ${archivingProduct.name}`);
      setArchivingProduct(null);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Unable to archive product.",
      );
    }
  }

  const columns = useMemo<DataTableColumnDef<ProductItem>[]>(
    () => [
      {
        accessorKey: "sku",
        header: "SKU",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium text-muted-foreground">
            {row.original.sku}
          </span>
        ),
      },
      {
        accessorKey: "name",
        header: "Product",
        cell: ({ row }) => (
          <div className="min-w-44">
            <p className="font-medium text-foreground">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">
              {row.original.categoryName}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "priceCents",
        header: "Price",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono text-sm font-medium text-foreground tabular-nums">
            {formatMoney(row.original.priceCents)}
          </span>
        ),
      },
      {
        accessorKey: "stockQuantity",
        header: "Stock / Min",
        meta: { align: "center" },
        cell: ({ row }) => (
          <div className="font-mono text-sm tabular-nums">
            <span className="font-semibold text-foreground">
              {row.original.stockQuantity}
            </span>
            <span className="text-muted-foreground">
              {" "}
              / {row.original.lowStockThreshold}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        meta: { align: "center" },
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: "Actions",
        meta: { align: "center" },
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center justify-center gap-1.5">
              {canAdjustStock ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-9"
                  aria-label={`Adjust stock for ${item.name}`}
                  title="Adjust stock"
                  onClick={() => {
                    trackEntityView("product", item.id);
                    setAdjustingProduct(item);
                  }}
                >
                  <PackagePlus className="size-4" aria-hidden="true" />
                </Button>
              ) : null}

              {canUpdate ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-9"
                  aria-label={`Edit ${item.name}`}
                  title="Edit product"
                  onClick={() => openEditDialog(item)}
                >
                  <Pencil className="size-4" aria-hidden="true" />
                </Button>
              ) : null}

              {canDelete && item.isActive ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-9 text-muted-foreground hover:text-destructive"
                  aria-label={`Archive ${item.name}`}
                  title="Archive product"
                  onClick={() => setArchivingProduct(item)}
                >
                  <Archive className="size-4" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [canAdjustStock, canUpdate, canDelete],
  );

  const selectedCategoryLabel =
    categoryId === "all"
      ? "All Categories"
      : (categories.find((c) => String(c.id) === categoryId)?.name ??
        "All Categories");

  const selectedStatusLabel =
    STATUS_FILTER_OPTIONS.find((opt) => opt.value === status)?.label ??
    "Active Menu";

  return (
    <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-6">
      <PageHeader
        title="Inventory Management"
        description="Add products, manage categories, update prices, and track stock."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canCreate || canUpdate ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setCategoriesOpen(true)}
                className="h-11 gap-2 bg-card px-4 text-sm font-medium"
              >
                <Tags className="size-4" aria-hidden="true" />
                Categories
              </Button>
            ) : null}

            <PermissionGate
              granted={permissions}
              permission={PERMISSIONS.PRODUCTS_CREATE}
            >
              <Button
                type="button"
                onClick={openCreateDialog}
                className="h-11 gap-2 bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add Product
              </Button>
            </PermissionGate>
          </div>
        }
      />

      {/* Operational KPI Strip */}
      <section
        aria-label="Inventory summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          label="Active Products"
          value={<NumberTicker value={summary?.activeSkuCount ?? 0} />}
          hint={`${summary?.totalUnitsInStock ?? 0} total units on hand`}
          icon={<Boxes className="size-4" />}
          isLoading={productsQuery.isLoading}
        />
        <StatCard
          label="Low Stock"
          value={<NumberTicker value={summary?.lowStockCount ?? 0} />}
          hint="Running low on stock"
          icon={<AlertTriangle className="size-4" />}
          isLoading={productsQuery.isLoading}
        />
        <StatCard
          label="Out of Stock"
          value={<NumberTicker value={summary?.outOfStockCount ?? 0} />}
          hint="Not available for sale"
          icon={<AlertTriangle className="size-4" />}
          isLoading={productsQuery.isLoading}
        />
        <StatCard
          label="Inventory Valuation"
          value={
            <NumberTicker
              value={summary?.totalValuationCents ?? 0}
              formatter={formatMoney}
            />
          }
          hint="Total value of active stock"
          icon={<Wallet className="size-4" />}
          isLoading={productsQuery.isLoading}
        />
      </section>

      {/* Filter Bar & SKU Guide */}
      <div className="space-y-2.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search products..."
              aria-label="Search inventory products"
              className="h-11 bg-card pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={categoryId}
              onValueChange={(value) => setCategoryId(value ?? "all")}
            >
              <SelectTrigger
                aria-label="Filter by category"
                className="h-11 min-w-40 bg-card"
              >
                <SelectValue>{selectedCategoryLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={status}
              onValueChange={(value) => {
                if (value) setStatus(value as ProductStatusFilter);
              }}
            >
              <SelectTrigger
                aria-label="Filter by stock status"
                className="h-11 min-w-36 bg-card"
              >
                <SelectValue>{selectedStatusLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <SkuFormatHint categories={categories} className="px-0.5" />
      </div>

      {/* Product Catalog DataTable */}
      <DataTable
        columns={columns}
        data={items}
        isLoading={productsQuery.isLoading}
        errorMessage={
          productsQuery.error instanceof Error
            ? productsQuery.error.message
            : null
        }
        onRetry={() => productsQuery.refetch()}
        pageSize={15}
        emptyTitle="No products match your filters"
        emptyDescription="Try a different search or filter, or add a new product."
        emptyIcon={<Boxes className="size-4" />}
        emptyAction={
          canCreate ? (
            <Button
              type="button"
              onClick={openCreateDialog}
              className="bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add Product
            </Button>
          ) : null
        }
      />

      <CategoryManagerDialog
        open={categoriesOpen}
        onOpenChange={setCategoriesOpen}
        permissions={permissions}
      />

      <ProductFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        categories={categories}
        product={editingProduct}
      />

      <AdjustStockDialog
        open={adjustingProduct !== null}
        onOpenChange={(open) => {
          if (!open) setAdjustingProduct(null);
        }}
        product={adjustingProduct}
      />

      <ConfirmDialog
        open={archivingProduct !== null}
        onOpenChange={(open) => {
          if (!open) setArchivingProduct(null);
        }}
        title={`Archive ${archivingProduct?.name ?? "product"}?`}
        description="This hides the item from the POS menu while keeping past orders and receipts saved. You can restore it anytime from Archived."
        confirmLabel="Archive Product"
        icon={Archive}
        isPending={archiveMutation.isPending}
        onConfirm={handleConfirmArchive}
      />
    </AnimatedContent>
  );
}
