"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, PackagePlus, Save } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  useCreateProduct,
  useUpdateProduct,
} from "@/features/inventory/hooks/use-inventory";
import {
  productFormSchema,
  type ProductFormValues,
} from "@/features/inventory/schemas";
import type { CategoryOption, ProductItem } from "@/features/inventory/types";
import { ApiClientError } from "@/lib/api-client";
import { fromMinorUnits, toMinorUnits } from "@/lib/money";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SkuFormatHint } from "./sku-format-hint";
import { Textarea } from "@/components/ui/textarea";

interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: readonly CategoryOption[];
  product: ProductItem | null;
}

export function ProductFormDialog({
  open,
  onOpenChange,
  categories,
  product,
}: ProductFormDialogProps) {
  const isEditing = product !== null;
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();
  const [formError, setFormError] = useState<string | null>(null);

  const defaultCategoryId = categories[0] ? String(categories[0].id) : "";

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      sku: "",
      name: "",
      description: "",
      categoryId: defaultCategoryId,
      priceMajor: "0.00",
      stockQuantity: "0",
      lowStockThreshold: "10",
      isActive: true,
    },
  });

  const selectedCategoryId = useWatch({ control, name: "categoryId" });
  const isActive = useWatch({ control, name: "isActive" });

  useEffect(() => {
    if (!open) return;

    if (product) {
      reset({
        sku: product.sku,
        name: product.name,
        description: product.description ?? "",
        categoryId: String(product.categoryId),
        priceMajor: fromMinorUnits(product.priceCents).toFixed(2),
        stockQuantity: String(product.stockQuantity),
        lowStockThreshold: String(product.lowStockThreshold),
        isActive: product.isActive,
      });
    } else {
      reset({
        sku: "",
        name: "",
        description: "",
        categoryId: defaultCategoryId,
        priceMajor: "",
        stockQuantity: "0",
        lowStockThreshold: "10",
        isActive: true,
      });
    }
  }, [open, product, defaultCategoryId, reset]);

  const isPending = createMutation.isPending || updateMutation.isPending;

  async function onSubmit(values: ProductFormValues) {
    setFormError(null);

    try {
      const priceCents = toMinorUnits(Number(values.priceMajor));
      const categoryId = Number(values.categoryId);
      const lowStockThreshold = Number(values.lowStockThreshold);

      if (isEditing && product) {
        await updateMutation.mutateAsync({
          id: product.id,
          input: {
            sku: values.sku.trim().toUpperCase(),
            name: values.name.trim(),
            description: values.description.trim() || null,
            categoryId,
            priceCents,
            lowStockThreshold,
            isActive: values.isActive,
          },
        });
        toast.success(`Updated ${values.name.trim()}`);
      } else {
        await createMutation.mutateAsync({
          sku: values.sku.trim().toUpperCase(),
          name: values.name.trim(),
          description: values.description.trim() || null,
          categoryId,
          priceCents,
          stockQuantity: Number(values.stockQuantity),
          lowStockThreshold,
        });
        toast.success(`Added ${values.name.trim()} to catalog`);
      }

      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
      } else {
        setFormError("Unable to save product. Please try again.");
      }
    }
  }

  const selectedCategory = categories.find(
    (c) => String(c.id) === selectedCategoryId,
  );
  const selectedCategoryLabel = selectedCategory?.name ?? "Select category";
  const skuPlaceholder =
    selectedCategory?.slug === "cheesecakes"
      ? "LC-CC-004"
      : selectedCategory?.slug === "puddings"
        ? "LC-PD-003"
        : "LC-CK-006";

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setFormError(null);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {isEditing ? "Edit Product" : "Add New Product"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update catalog details, pricing, and restock threshold. Use Adjust Stock for quantity changes."
              : "Add a menu item with its SKU, counter price, initial stock, and low-stock threshold."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <DialogBody className="space-y-4 py-0.5">
          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {formError}
            </div>
          ) : null}

          <div className="space-y-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="product-sku">SKU</Label>
                <Input
                  id="product-sku"
                  placeholder={skuPlaceholder}
                  className="h-10 bg-background font-mono uppercase"
                  aria-invalid={Boolean(errors.sku)}
                  {...register("sku")}
                />
                {errors.sku ? (
                  <p className="text-xs text-destructive">{errors.sku.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="product-category">Category</Label>
                <Select
                  value={selectedCategoryId}
                  onValueChange={(value) => {
                    if (value) {
                      setValue("categoryId", value, { shouldValidate: true });
                    }
                  }}
                >
                  <SelectTrigger
                    id="product-category"
                    className="h-10 w-full bg-background"
                  >
                    <SelectValue>{selectedCategoryLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={String(cat.id)}>
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.categoryId ? (
                  <p className="text-xs text-destructive">
                    {errors.categoryId.message}
                  </p>
                ) : null}
              </div>
            </div>
            <SkuFormatHint className="text-[11px]" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="product-name">Product Name</Label>
            <Input
              id="product-name"
              placeholder="e.g. Pistachio Cream Cookie"
              className="h-10 bg-background"
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />
            {errors.name ? (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="product-description">Description (Optional)</Label>
            <Textarea
              id="product-description"
              rows={2}
              placeholder="Short counter note or flavor profile"
              className="bg-background"
              {...register("description")}
            />
            {errors.description ? (
              <p className="text-xs text-destructive">
                {errors.description.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="product-price">Price (PHP)</Label>
              <Input
                id="product-price"
                type="text"
                inputMode="decimal"
                placeholder="145.00"
                className="h-10 bg-background font-mono tabular-nums"
                aria-invalid={Boolean(errors.priceMajor)}
                {...register("priceMajor")}
              />
              {errors.priceMajor ? (
                <p className="text-xs text-destructive">
                  {errors.priceMajor.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="product-stock">
                {isEditing ? "Current Stock" : "Initial Stock"}
              </Label>
              <Input
                id="product-stock"
                type="text"
                inputMode="numeric"
                disabled={isEditing}
                className="h-10 bg-background font-mono tabular-nums disabled:opacity-60"
                aria-invalid={Boolean(errors.stockQuantity)}
                {...register("stockQuantity")}
              />
              {errors.stockQuantity ? (
                <p className="text-xs text-destructive">
                  {errors.stockQuantity.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="product-threshold">Low-Stock Alert</Label>
              <Input
                id="product-threshold"
                type="text"
                inputMode="numeric"
                placeholder="10"
                className="h-10 bg-background font-mono tabular-nums"
                aria-invalid={Boolean(errors.lowStockThreshold)}
                {...register("lowStockThreshold")}
              />
              {errors.lowStockThreshold ? (
                <p className="text-xs text-destructive">
                  {errors.lowStockThreshold.message}
                </p>
              ) : null}
            </div>
          </div>

          {isEditing ? (
            <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/40 px-3.5 py-2.5">
              <div>
                <Label htmlFor="product-active" className="text-sm font-medium">
                  Active on POS Menu
                </Label>
                <p className="text-xs text-muted-foreground">
                  Turn off to hide from counter checkout without losing order
                  history.
                </p>
              </div>
              <Switch
                id="product-active"
                checked={isActive}
                onCheckedChange={(checked) =>
                  setValue("isActive", checked, { shouldDirty: true })
                }
              />
            </div>
          ) : null}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
              className="h-11 w-full px-5 sm:flex-1"
            >
              Cancel
            </Button>
            <InteractiveHoverButton
              type="submit"
              disabled={isPending}
              icon={
                isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : isEditing ? (
                  <Save className="size-4" />
                ) : (
                  <PackagePlus className="size-4" />
                )
              }
              className="h-11 w-full px-5 sm:flex-1"
            >
              {isPending
                ? "Saving…"
                : isEditing
                  ? "Save Changes"
                  : "Create Product"}
            </InteractiveHoverButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
