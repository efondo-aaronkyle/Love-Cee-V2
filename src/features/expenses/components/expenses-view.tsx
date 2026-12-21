"use client";

import { useMemo, useState } from "react";
import {
  Download,
  Pencil,
  Percent,
  Plus,
  Receipt,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { IconStack } from "@/components/reui/icon-stack";
import {
  AnimatedContent,
  PAGE_ENTRANCE_PROPS,
} from "@/components/reactbits/animated-content";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  DataTable,
  type DataTableColumnDef,
} from "@/components/shared/data-table";
import {
  DateRangeFilter,
  type DateRangeValue,
} from "@/components/shared/date-range-filter";
import { PageHeader } from "@/components/shared/page-header";
import { PermissionGate } from "@/components/shared/permission-gate";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { trackEntityView } from "@/features/audit-logs/lib/track-view";
import {
  useDeleteExpense,
  useExpenses,
} from "@/features/expenses/hooks/use-expenses";
import {
  EXPENSE_CATEGORY_META,
  EXPENSE_PAYMENT_LABELS,
  formatExpenseDateLabel,
  formatSignedMoney,
} from "@/features/expenses/lib/format";
import {
  expenseCategories,
  type ExpenseCategoryFilter,
  type ExpensePaymentMethodFilter,
} from "@/features/expenses/schemas";
import type { ExpenseItem } from "@/features/expenses/types";
import { ApiClientError } from "@/lib/api-client";
import {
  getTodayBusinessDate,
  shiftBusinessDate,
  toCsvString,
} from "@/lib/date-range";
import { formatMoney, fromMinorUnits } from "@/lib/money";
import {
  PERMISSIONS,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { ExpenseFormDialog } from "./expense-form-dialog";

const CATEGORY_FILTER_OPTIONS: readonly {
  value: ExpenseCategoryFilter;
  label: string;
}[] = [
  { value: "all", label: "All Categories" },
  ...expenseCategories.map((cat) => ({
    value: cat,
    label: EXPENSE_CATEGORY_META[cat].label,
  })),
];

const PAYMENT_FILTER_OPTIONS: readonly {
  value: ExpensePaymentMethodFilter;
  label: string;
}[] = [
  { value: "all", label: "All Payments" },
  { value: "cash", label: "Cash" },
  { value: "gcash", label: "GCash" },
  { value: "bank_transfer", label: "Bank Transfer" },
];

const EMPTY_ITEMS: ExpenseItem[] = [];

function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface ExpensesViewProps {
  permissions: readonly PermissionKey[];
}

export function ExpensesView({ permissions }: ExpensesViewProps) {
  const [dateRange, setDateRange] = useState<DateRangeValue>(() => {
    const today = getTodayBusinessDate();
    return { from: shiftBusinessDate(today, -29), to: today };
  });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ExpenseCategoryFilter>("all");
  const [paymentMethod, setPaymentMethod] =
    useState<ExpensePaymentMethodFilter>("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(
    null,
  );
  const [deletingExpense, setDeletingExpense] = useState<ExpenseItem | null>(
    null,
  );

  const canManage = hasPermission(permissions, PERMISSIONS.EXPENSES_MANAGE);

  const expensesQuery = useExpenses({
    search,
    category,
    paymentMethod,
    from: dateRange.from,
    to: dateRange.to,
  });
  const deleteMutation = useDeleteExpense();

  const items = expensesQuery.data?.items ?? EMPTY_ITEMS;
  const summary = expensesQuery.data?.summary;

  function openCreateDialog() {
    setEditingExpense(null);
    setFormOpen(true);
  }

  function openEditDialog(expense: ExpenseItem) {
    trackEntityView("expense", expense.id);
    setEditingExpense(expense);
    setFormOpen(true);
  }

  async function handleConfirmDelete() {
    if (!deletingExpense) return;
    try {
      await deleteMutation.mutateAsync(deletingExpense.id);
      toast.success(`Removed "${deletingExpense.title}"`);
      setDeletingExpense(null);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Could not remove expense",
      );
    }
  }

  function handleExportCsv() {
    const today = getTodayBusinessDate();
    const csv = toCsvString(
      [
        "Date",
        "Expense",
        "Category",
        "Paid Via",
        "Supplier / Store",
        "Amount (PHP)",
        "Notes",
        "Recorded By",
      ],
      items.map((row) => [
        row.expenseDate,
        row.title,
        EXPENSE_CATEGORY_META[row.category].label,
        EXPENSE_PAYMENT_LABELS[row.paymentMethod],
        row.vendor ?? "",
        fromMinorUnits(row.amountCents).toFixed(2),
        row.notes ?? "",
        row.recordedByName ?? "",
      ]),
    );
    triggerCsvDownload(`lovecee-expenses-${today}.csv`, csv);
    toast.success("Exported Expenses CSV");
  }

  const columns = useMemo<DataTableColumnDef<ExpenseItem>[]>(() => {
    const base: DataTableColumnDef<ExpenseItem>[] = [
      {
        accessorKey: "title",
        header: "Expense",
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="min-w-44">
              <p className="font-medium text-foreground">{item.title}</p>
              {item.vendor || item.notes ? (
                <p className="max-w-72 truncate text-xs text-muted-foreground">
                  {[item.vendor, item.notes].filter(Boolean).join(" · ")}
                </p>
              ) : null}
            </div>
          );
        },
      },
      {
        accessorKey: "expenseDate",
        header: "Date",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {formatExpenseDateLabel(row.original.expenseDate)}
          </span>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        meta: { align: "center" },
        cell: ({ row }) => {
          const meta = EXPENSE_CATEGORY_META[row.original.category];
          return (
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
                meta.badgeClass,
              )}
            >
              {meta.label}
            </span>
          );
        },
      },
      {
        accessorKey: "paymentMethod",
        header: "Paid Via",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {EXPENSE_PAYMENT_LABELS[row.original.paymentMethod]}
          </span>
        ),
      },
      {
        accessorKey: "amountCents",
        header: "Amount",
        meta: { align: "center" },
        cell: ({ row }) => (
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {formatMoney(row.original.amountCents)}
          </span>
        ),
      },
    ];

    if (canManage) {
      base.push({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        meta: { align: "center" },
        cell: ({ row }) => {
          const expense = row.original;
          return (
            <div className="flex items-center justify-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => openEditDialog(expense)}
                aria-label={`Edit ${expense.title}`}
                title="Edit expense"
                className="text-muted-foreground hover:text-foreground"
              >
                <Pencil className="size-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setDeletingExpense(expense)}
                aria-label={`Remove ${expense.title}`}
                title="Remove expense"
                className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          );
        },
      });
    }

    return base;
  }, [canManage]);

  const selectedCategoryLabel =
    CATEGORY_FILTER_OPTIONS.find((opt) => opt.value === category)?.label ??
    "All Categories";
  const selectedPaymentLabel =
    PAYMENT_FILTER_OPTIONS.find((opt) => opt.value === paymentMethod)?.label ??
    "All Payments";

  const netProfitCents = summary?.netProfitCents ?? 0;
  const marginPercent = summary?.profitMarginPercent ?? 0;

  return (
    <AnimatedContent {...PAGE_ENTRANCE_PROPS} className="space-y-6">
      <PageHeader
        title="Expenses & Profit"
        description="Track shop spending and see how much profit you keep."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              disabled={items.length === 0}
              className="h-11 gap-2 bg-card px-4 text-sm font-medium"
            >
              <Download className="size-4" aria-hidden="true" />
              Export CSV
            </Button>

            <PermissionGate
              granted={permissions}
              permission={PERMISSIONS.EXPENSES_MANAGE}
            >
              <Button
                type="button"
                onClick={openCreateDialog}
                className="h-11 gap-2 bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                <Plus className="size-4" aria-hidden="true" />
                Add Expense
              </Button>
            </PermissionGate>
          </div>
        }
      />

      {/* Date Range Filter */}
      <DateRangeFilter value={dateRange} onChange={setDateRange} />

      {/* Profit & Cost KPI Strip */}
      <section
        aria-label="Profit and expense summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          label="Total Sales"
          value={
            <NumberTicker
              value={summary?.grossSalesCents ?? 0}
              formatter={formatMoney}
            />
          }
          hint="Money earned from orders"
          icon={<TrendingUp className="size-4" />}
          isLoading={expensesQuery.isLoading}
        />
        <StatCard
          label="Total Expenses"
          value={
            <NumberTicker
              value={summary?.totalExpensesCents ?? 0}
              formatter={formatMoney}
            />
          }
          hint={`${summary?.expenseCount ?? 0} ${summary?.expenseCount === 1 ? "expense" : "expenses"} recorded`}
          icon={<Receipt className="size-4" />}
          isLoading={expensesQuery.isLoading}
        />
        <StatCard
          label="Net Profit"
          value={
            <NumberTicker
              value={netProfitCents}
              formatter={formatSignedMoney}
            />
          }
          hint="Total sales minus expenses"
          icon={<Wallet className="size-4" />}
          isLoading={expensesQuery.isLoading}
        />
        <StatCard
          label="Profit Margin"
          value={
            <NumberTicker
              value={Math.round(marginPercent * 10)}
              formatter={(v) => `${(v / 10).toFixed(1)}%`}
            />
          }
          hint="How much of each sale you keep"
          icon={<Percent className="size-4" />}
          isLoading={expensesQuery.isLoading}
        />
      </section>

      {/* Spending Breakdown by Category */}
      <section
        aria-label="Spending by category"
        className="rounded-xl border border-border bg-card p-5"
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-base font-semibold text-foreground">
              Spending Breakdown
            </h2>
            <p className="text-xs text-muted-foreground">
              Where your money went for these dates.
            </p>
          </div>
          {summary && summary.totalExpensesCents > 0 ? (
            <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {formatMoney(summary.totalExpensesCents)} total
            </span>
          ) : null}
        </div>

        {expensesQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        ) : !summary || summary.byCategory.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 py-6 text-center">
            <IconStack aria-hidden="true" className="h-16 w-14">
              <Receipt className="size-3.5" />
            </IconStack>
            <p className="text-sm text-muted-foreground">
              No expenses recorded for these dates yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(210px,1fr))]">
            {summary.byCategory.map((entry) => {
              const meta = EXPENSE_CATEGORY_META[entry.category];
              return (
                <div
                  key={entry.category}
                  className="space-y-1.5 rounded-lg border border-border/80 bg-background/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {meta.label}
                    </span>
                    <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                      {formatMoney(entry.totalCents)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        meta.barClass,
                      )}
                      style={{
                        width: `${Math.min(100, Math.max(4, entry.sharePercent))}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      {entry.count} {entry.count === 1 ? "expense" : "expenses"}
                    </span>
                    <span className="font-mono tabular-nums">
                      {entry.sharePercent.toFixed(1)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search expense, supplier, or note..."
            aria-label="Search expenses"
            className="h-11 bg-card pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={category}
            onValueChange={(value) => {
              if (value) setCategory(value as ExpenseCategoryFilter);
            }}
          >
            <SelectTrigger
              aria-label="Filter by expense category"
              className="h-11 min-w-40 bg-card"
            >
              <SelectValue>{selectedCategoryLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_FILTER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={paymentMethod}
            onValueChange={(value) => {
              if (value) setPaymentMethod(value as ExpensePaymentMethodFilter);
            }}
          >
            <SelectTrigger
              aria-label="Filter by payment method"
              className="h-11 min-w-36 bg-card"
            >
              <SelectValue>{selectedPaymentLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_FILTER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Expenses Table */}
      <DataTable
        columns={columns}
        data={items}
        isLoading={expensesQuery.isLoading}
        errorMessage={
          expensesQuery.error instanceof Error
            ? expensesQuery.error.message
            : null
        }
        onRetry={() => expensesQuery.refetch()}
        pageSize={15}
        emptyTitle="No expenses found"
        emptyDescription="Add ingredient runs, packaging costs, or booth fees to track your real net profit."
        emptyIcon={<Wallet className="size-4" />}
        emptyAction={
          canManage ? (
            <Button
              type="button"
              onClick={openCreateDialog}
              className="bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add Expense
            </Button>
          ) : null
        }
      />

      <ExpenseFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        expense={editingExpense}
      />

      <ConfirmDialog
        open={deletingExpense !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingExpense(null);
        }}
        title="Remove this expense?"
        description={`"${deletingExpense?.title ?? "This expense"}" will be removed from your expenses and profit summary.`}
        confirmLabel="Remove Expense"
        icon={Trash2}
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </AnimatedContent>
  );
}
