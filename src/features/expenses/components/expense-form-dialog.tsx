"use client";

import { useState } from "react";
import {
  Banknote,
  Building2,
  ChefHat,
  Loader2,
  MoreHorizontal,
  Package,
  Receipt,
  Save,
  Smartphone,
  Store,
  Truck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { DatePicker } from "@/components/shared/date-picker";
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
import { Input } from "@/components/ui/input";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useCreateExpense,
  useUpdateExpense,
} from "@/features/expenses/hooks/use-expenses";
import { EXPENSE_CATEGORY_META } from "@/features/expenses/lib/format";
import {
  createExpenseSchema,
  expenseCategories,
  type ExpenseCategory,
  type ExpensePaymentMethod,
} from "@/features/expenses/schemas";
import type { ExpenseItem } from "@/features/expenses/types";
import { ApiClientError } from "@/lib/api-client";
import { getTodayBusinessDate } from "@/lib/date-range";
import { fromMinorUnits, toMinorUnits } from "@/lib/money";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<ExpenseCategory, typeof ChefHat> = {
  ingredients: ChefHat,
  packaging: Package,
  booth_rent: Store,
  delivery: Truck,
  utilities: Zap,
  other: MoreHorizontal,
};

const PAYMENT_OPTIONS: readonly {
  value: ExpensePaymentMethod;
  label: string;
  icon: typeof Banknote;
}[] = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "gcash", label: "GCash", icon: Smartphone },
  { value: "bank_transfer", label: "Bank Transfer", icon: Building2 },
];

interface ExpenseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense?: ExpenseItem | null;
}

function ExpenseFormBody({
  expense,
  onClose,
}: {
  expense?: ExpenseItem | null;
  onClose: () => void;
}) {
  const isEditing = Boolean(expense);
  const createMutation = useCreateExpense();
  const updateMutation = useUpdateExpense();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [category, setCategory] = useState<ExpenseCategory>(
    expense?.category ?? "ingredients",
  );
  const [title, setTitle] = useState(expense?.title ?? "");
  const [amountText, setAmountText] = useState(
    expense ? fromMinorUnits(expense.amountCents).toFixed(2) : "",
  );
  const [expenseDate, setExpenseDate] = useState(
    expense?.expenseDate ?? getTodayBusinessDate(),
  );
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>(
    expense?.paymentMethod ?? "cash",
  );
  const [vendor, setVendor] = useState(expense?.vendor ?? "");
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedAmount = amountText.trim();
    const amountCents = /^\d+(\.\d{1,2})?$/.test(trimmedAmount)
      ? toMinorUnits(Number(trimmedAmount))
      : 0;

    const payload = {
      title: title.trim(),
      category,
      paymentMethod,
      amountCents,
      expenseDate,
      vendor: vendor.trim() || null,
      notes: notes.trim() || null,
    };

    const parsed = createExpenseSchema.safeParse(payload);
    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Please check the expense details.",
      );
      return;
    }

    try {
      if (isEditing && expense) {
        await updateMutation.mutateAsync({
          id: expense.id,
          input: parsed.data,
        });
        toast.success(`Updated "${parsed.data.title}"`);
      } else {
        await createMutation.mutateAsync(parsed.data);
        toast.success(`Added expense "${parsed.data.title}"`);
      }
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Could not save expense. Please try again.");
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
      <DialogBody className="max-h-[70vh] space-y-3.5 py-0.5">
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        ) : null}

        {/* Expense Category */}
        <div className="space-y-1.5">
          <Label>Expense Type</Label>
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Expense category"
          >
            {expenseCategories.map((cat) => {
              const Icon = CATEGORY_ICONS[cat];
              const meta = EXPENSE_CATEGORY_META[cat];
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setCategory(cat)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors",
                    active
                      ? "border-primary bg-primary/10 text-primary shadow-2xs"
                      : "border-border bg-background text-foreground hover:bg-secondary",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-md",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-muted-foreground",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <span className="truncate text-xs font-semibold">
                    {meta.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Expense Name */}
        <div className="space-y-1.5">
          <Label htmlFor="expense-title">What did you pay for?</Label>
          <Input
            id="expense-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              category === "ingredients"
                ? "e.g. Butter, chocolate chips & Biscoff"
                : category === "packaging"
                  ? "e.g. 100 pcs Box of 6 & ribbons"
                  : category === "booth_rent"
                    ? "e.g. Weekend Pop-Up Booth fee"
                    : category === "delivery"
                      ? "e.g. Lalamove rider top-up"
                      : "e.g. Electricity or baking supplies"
            }
            className="h-10 bg-background"
            required
          />
        </div>

        {/* Amount & Date */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="expense-amount">Amount (PHP)</Label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-sm text-muted-foreground"
              >
                ₱
              </span>
              <Input
                id="expense-amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                className="h-10 bg-background pl-8 font-mono tabular-nums"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Date Paid</Label>
            <DatePicker
              value={expenseDate}
              onChange={(nextDate) => {
                if (nextDate) setExpenseDate(nextDate);
              }}
              ariaLabel="Expense date"
              className="h-10 w-full bg-background"
            />
          </div>
        </div>

        {/* Payment Method */}
        <div className="space-y-1.5">
          <Label>Paid Via</Label>
          <div
            className="grid grid-cols-3 gap-2"
            role="radiogroup"
            aria-label="Payment method"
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
                  onClick={() => setPaymentMethod(option.value)}
                  className={cn(
                    "flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                    active
                      ? "border-primary bg-primary/10 font-semibold text-primary shadow-2xs"
                      : "border-border bg-background text-foreground hover:bg-secondary",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Supplier & Notes */}
        <div className="space-y-1.5">
          <Label htmlFor="expense-vendor">Supplier / Store (Optional)</Label>
          <Input
            id="expense-vendor"
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
            placeholder="e.g. All About Baking, Shopee, or Lalamove"
            className="h-10 bg-background"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="expense-notes">Notes (Optional)</Label>
          <Textarea
            id="expense-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Receipt number, item breakdown, or reminder..."
            className="resize-none bg-background"
          />
        </div>
      </DialogBody>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={onClose}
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
              <Receipt className="size-4" />
            )
          }
          className="h-11 w-full px-5 sm:flex-1"
        >
          {isPending
            ? "Saving…"
            : isEditing
              ? "Save Changes"
              : "Add Expense"}
        </InteractiveHoverButton>
      </DialogFooter>
    </form>
  );
}

export function ExpenseFormDialog({
  open,
  onOpenChange,
  expense,
}: ExpenseFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {expense ? "Edit Expense" : "Add Expense"}
          </DialogTitle>
          <DialogDescription>
            {expense
              ? "Change the cost, category, date, or notes below."
              : "Log what you spent on ingredients, packaging, booths, or bills."}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <ExpenseFormBody
            key={expense?.id ?? "new-expense"}
            expense={expense}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
