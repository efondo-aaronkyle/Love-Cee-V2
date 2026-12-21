"use client";

import { useMemo, useState } from "react";
import {
  Box,
  Check,
  Loader2,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from "@/features/inventory/hooks/use-inventory";
import {
  createCategorySchema,
  suggestSkuPrefix,
} from "@/features/inventory/schemas";
import type { CategoryOption } from "@/features/inventory/types";
import { ApiClientError } from "@/lib/api-client";
import {
  PERMISSIONS,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";

type VisibilityFilter = "all" | "shown" | "hidden";

interface CategoryManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  permissions: readonly PermissionKey[];
}

export function CategoryManagerDialog({
  open,
  onOpenChange,
  permissions,
}: CategoryManagerDialogProps) {
  const canCreate = hasPermission(permissions, PERMISSIONS.PRODUCTS_CREATE);
  const canUpdate = hasPermission(permissions, PERMISSIONS.PRODUCTS_UPDATE);
  const canDelete = hasPermission(permissions, PERMISSIONS.PRODUCTS_DELETE);

  const categoriesQuery = useCategories({
    includeInactive: true,
    enabled: open,
  });
  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();
  const deleteMutation = useDeleteCategory();

  const [newName, setNewName] = useState("");
  const [newPrefix, setNewPrefix] = useState("");
  const [prefixTouched, setPrefixTouched] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [visibilityFilter, setVisibilityFilter] =
    useState<VisibilityFilter>("all");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrefix, setEditPrefix] = useState("");
  const [deletingCategory, setDeletingCategory] =
    useState<CategoryOption | null>(null);

  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );

  const isFiltered = search.trim().length > 0 || visibilityFilter !== "all";

  const visibleCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    return categories.filter((category) => {
      if (visibilityFilter === "shown" && !category.isActive) return false;
      if (visibilityFilter === "hidden" && category.isActive) return false;
      if (!query) return true;
      return (
        category.name.toLowerCase().includes(query) ||
        (category.skuPrefix ?? "").toLowerCase().includes(query)
      );
    });
  }, [categories, search, visibilityFilter]);

  function handleNameChange(value: string) {
    setNewName(value);
    if (!prefixTouched) {
      setNewPrefix(suggestSkuPrefix(value));
    }
  }

  async function handleAddCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddError(null);

    const parsed = createCategorySchema.safeParse({
      name: newName,
      skuPrefix: newPrefix,
    });

    if (!parsed.success) {
      setAddError(
        parsed.error.issues[0]?.message ??
          "Enter a category name and short code.",
      );
      return;
    }

    try {
      await createMutation.mutateAsync(parsed.data);
      toast.success(`Added "${parsed.data.name}"`);
      setNewName("");
      setNewPrefix("");
      setPrefixTouched(false);
    } catch (error) {
      setAddError(
        error instanceof ApiClientError
          ? error.message
          : "Could not add category.",
      );
    }
  }

  function startEdit(category: CategoryOption) {
    setEditingId(category.id);
    setEditName(category.name);
    setEditPrefix(category.skuPrefix ?? suggestSkuPrefix(category.name));
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditPrefix("");
  }

  async function saveEdit(categoryId: number) {
    const parsed = createCategorySchema.safeParse({
      name: editName,
      skuPrefix: editPrefix,
    });

    if (!parsed.success) {
      toast.error(
        parsed.error.issues[0]?.message ??
          "Check the category name and short code.",
      );
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: categoryId,
        input: {
          name: parsed.data.name,
          skuPrefix: parsed.data.skuPrefix,
        },
      });
      toast.success(`Updated "${parsed.data.name}"`);
      cancelEdit();
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Could not update category.",
      );
    }
  }

  async function handleToggleActive(category: CategoryOption, checked: boolean) {
    try {
      await updateMutation.mutateAsync({
        id: category.id,
        input: { isActive: checked },
      });
      const isCookies = category.slug === "cookies";
      toast.success(
        checked
          ? isCookies
            ? `"${category.name}" and Build Cookie Box are now shown on POS`
            : `"${category.name}" is now shown on POS`
          : isCookies
            ? `"${category.name}" and Build Cookie Box are hidden from POS`
            : `"${category.name}" is hidden from POS`,
      );
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Could not update category visibility.",
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCategory) return;
    try {
      await deleteMutation.mutateAsync(deletingCategory.id);
      toast.success(`Removed "${deletingCategory.name}"`);
      setDeletingCategory(null);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Could not remove category.",
      );
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-xl">
              <Tags className="size-5 text-primary" aria-hidden="true" />
              Manage Categories
            </DialogTitle>
            <DialogDescription>
              Add, rename, or hide categories shown on Point of Sale.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            {/* Pinned Add Category Form */}
            {canCreate ? (
              <form
                onSubmit={handleAddCategory}
                className="space-y-2 rounded-xl border border-border bg-secondary/35 p-3"
                noValidate
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="min-w-0 flex-1 space-y-1">
                    <Label htmlFor="new-category-name" className="text-xs">
                      Category Name
                    </Label>
                    <Input
                      id="new-category-name"
                      value={newName}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder="e.g. Brownies or Drinks"
                      className="h-9 bg-background"
                    />
                  </div>

                  <div className="w-full space-y-1 sm:w-28">
                    <Label htmlFor="new-category-prefix" className="text-xs">
                      SKU Code
                    </Label>
                    <Input
                      id="new-category-prefix"
                      value={newPrefix}
                      onChange={(e) => {
                        setPrefixTouched(true);
                        setNewPrefix(e.target.value.toUpperCase());
                      }}
                      maxLength={6}
                      placeholder="e.g. BR"
                      className="h-9 bg-background font-mono uppercase placeholder:normal-case"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={createMutation.isPending}
                    className="h-9 gap-1.5 bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
                  >
                    {createMutation.isPending ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Plus className="size-4" aria-hidden="true" />
                    )}
                    Add
                  </Button>
                </div>

                {addError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {addError}
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Short code used in product SKUs (e.g.{" "}
                    <code className="font-mono">BR</code> →{" "}
                    <code className="font-mono">LC-BR-001</code>).
                  </p>
                )}
              </form>
            ) : null}

            {/* Pinned Search & Visibility Filter */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search ${categories.length} categories...`}
                  aria-label="Search categories"
                  className="h-9 bg-background pl-8 text-xs"
                />
              </div>

              <div
                className="inline-flex rounded-lg border border-border bg-secondary/45 p-0.5 text-xs"
                role="tablist"
                aria-label="Filter categories by visibility"
              >
                {(
                  [
                    { value: "all", label: "All" },
                    { value: "shown", label: "Shown" },
                    { value: "hidden", label: "Hidden" },
                  ] as const
                ).map((tab) => {
                  const active = visibilityFilter === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setVisibilityFilter(tab.value)}
                      className={cn(
                        "h-7 rounded-md px-2.5 font-medium transition-colors",
                        active
                          ? "bg-card text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Scrollable Categories List */}
            <div className="rounded-xl border border-border bg-background/40">
              <div className="flex items-center justify-between border-b border-border/80 px-3 py-2 text-[11px] text-muted-foreground">
                <span className="font-semibold text-foreground">
                  Categories ({visibleCategories.length}
                  {isFiltered ? ` of ${categories.length}` : ""})
                </span>
                <span>Switch shows or hides on POS</span>
              </div>

              <ScrollArea className="h-64">
                <div className="p-2 pr-3">
                  {categoriesQuery.isLoading ? (
                    <div aria-busy="true" className="space-y-1.5">
                      {Array.from({ length: 4 }).map((_, idx) => (
                        <Skeleton key={idx} className="h-11 w-full rounded-lg" />
                      ))}
                    </div>
                  ) : visibleCategories.length === 0 ? (
                    <div className="py-10 text-center text-xs text-muted-foreground">
                      No categories match your filter.
                    </div>
                  ) : (
                    <ul className="space-y-1.5">
                      {visibleCategories.map((category) => {
                        const isProtected = category.slug === "cookies";
                        const isEditing = editingId === category.id;
                        const canRemove =
                          canDelete &&
                          !isProtected &&
                          category.productCount === 0;
                        const removeDisabledReason = isProtected
                          ? "Required by Cookie Box Builder"
                          : `Move or archive its ${category.productCount} ${category.productCount === 1 ? "product" : "products"} first, or hide it with the switch`;

                        return (
                          <li
                            key={category.id}
                            className={cn(
                              "rounded-lg border border-border/85 bg-card px-3 py-2.5 transition-colors",
                              !category.isActive && "opacity-65",
                            )}
                          >
                            {isEditing ? (
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <Input
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  aria-label="Edit category name"
                                  className="h-8 flex-1 bg-background text-sm"
                                />
                                <Input
                                  value={editPrefix}
                                  onChange={(e) =>
                                    setEditPrefix(e.target.value.toUpperCase())
                                  }
                                  maxLength={6}
                                  aria-label="Edit SKU code"
                                  className="h-8 w-24 bg-background font-mono text-xs uppercase"
                                />
                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    disabled={updateMutation.isPending}
                                    onClick={() => saveEdit(category.id)}
                                    aria-label="Save category changes"
                                    className="bg-primary text-primary-foreground hover:bg-primary-hover"
                                  >
                                    <Check
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={cancelEdit}
                                    aria-label="Cancel editing category"
                                  >
                                    <X
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="truncate text-sm font-semibold text-foreground">
                                      {category.name}
                                    </span>
                                    {category.skuPrefix ? (
                                      <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                                        {category.skuPrefix}
                                      </code>
                                    ) : null}
                                    {isProtected ? (
                                      <span
                                        title="Hiding Cookies also hides Build Cookie Box on POS"
                                        className="inline-flex items-center gap-1 rounded-full bg-accent/55 px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground"
                                      >
                                        <Box
                                          className="size-2.5"
                                          aria-hidden="true"
                                        />
                                        Cookie Box
                                      </span>
                                    ) : null}
                                    <span className="text-[11px] text-muted-foreground">
                                      · {category.productCount}{" "}
                                      {category.productCount === 1
                                        ? "item"
                                        : "items"}
                                    </span>
                                    {!category.isActive ? (
                                      <span className="text-[11px] font-medium text-muted-foreground">
                                        · Hidden
                                      </span>
                                    ) : null}
                                  </div>
                                </div>

                                {/* Aligned Action Controls */}
                                <div className="flex shrink-0 items-center gap-1">
                                  {canUpdate ? (
                                    <>
                                      <Switch
                                        checked={category.isActive}
                                        disabled={updateMutation.isPending}
                                        onCheckedChange={(checked) =>
                                          handleToggleActive(category, checked)
                                        }
                                        aria-label={`Show ${category.name} on POS`}
                                        title={
                                          category.isActive
                                            ? isProtected
                                              ? "Shown on POS (turning off also hides Build Cookie Box)"
                                              : "Shown on POS (click to hide)"
                                            : "Hidden from POS (click to show)"
                                        }
                                      />

                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={() => startEdit(category)}
                                        aria-label={`Edit ${category.name}`}
                                        title="Rename or change SKU code"
                                        className="text-muted-foreground hover:text-foreground"
                                      >
                                        <Pencil
                                          className="size-3.5"
                                          aria-hidden="true"
                                        />
                                      </Button>
                                    </>
                                  ) : null}

                                  {canDelete ? (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      disabled={!canRemove}
                                      onClick={() =>
                                        setDeletingCategory(category)
                                      }
                                      aria-label={`Remove ${category.name}`}
                                      title={
                                        canRemove
                                          ? "Remove empty category"
                                          : removeDisabledReason
                                      }
                                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                                    >
                                      <Trash2
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                    </Button>
                                  ) : null}
                                </div>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </ScrollArea>
            </div>

            <p className="text-[11px] text-muted-foreground">
              Categories with items can be hidden with the switch. Only empty
              categories can be deleted.
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-11 w-full sm:w-auto sm:min-w-28"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deletingCategory !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDeletingCategory(null);
        }}
        title="Remove this category?"
        description={`"${deletingCategory?.name ?? "This category"}" has no products and will be removed from your menu categories.`}
        confirmLabel="Remove Category"
        icon={Trash2}
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
