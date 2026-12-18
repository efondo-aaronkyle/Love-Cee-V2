"use client";

import { useState } from "react";
import { Ban, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useVoidOrder } from "@/features/dashboard/hooks/use-analytics";
import type { OrderHistoryItem } from "@/features/orders/types";
import { ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface VoidOrderDialogProps {
  order: OrderHistoryItem | null;
  onClose: () => void;
}

function VoidOrderForm({
  order,
  onClose,
}: {
  order: OrderHistoryItem;
  onClose: () => void;
}) {
  const voidMutation = useVoidOrder();
  const [reason, setReason] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (reason.trim().length < 3) {
      setErrorMessage("Enter a short reason (at least 3 characters).");
      return;
    }

    try {
      await voidMutation.mutateAsync({
        orderId: order.id,
        reason: reason.trim(),
      });
      toast.success(`Voided ${order.receiptNumber} and restored stock`);
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.message
          : "Unable to void order. Please try again.",
      );
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <DialogBody className="space-y-4 py-0.5">
      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="rounded-lg border border-border bg-secondary/45 px-3.5 py-2.5 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Receipt</span>
          <span className="font-mono font-semibold">{order.receiptNumber}</span>
        </div>
        <div className="mt-1 flex justify-between">
          <span className="text-muted-foreground">Order Total</span>
          <span className="font-mono font-semibold tabular-nums">
            {formatMoney(order.totalCents)}
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="void-reason">Reason for Voiding</Label>
        <Textarea
          id="void-reason"
          rows={3}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="e.g. Wrong item rung up, customer cancelled before pickup"
          className="bg-background"
          autoFocus
        />
      </div>
      </DialogBody>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={voidMutation.isPending}
          onClick={onClose}
          className="h-11 w-full px-5 sm:flex-1"
        >
          Keep Order
        </Button>
        <InteractiveHoverButton
          type="submit"
          disabled={voidMutation.isPending}
          icon={
            voidMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Ban className="size-4" />
            )
          }
          className="h-11 w-full px-5 sm:flex-1"
        >
          {voidMutation.isPending ? "Voiding…" : "Void Order & Restore Stock"}
        </InteractiveHoverButton>
      </DialogFooter>
    </form>
  );
}

export function VoidOrderDialog({ order, onClose }: VoidOrderDialogProps) {
  if (!order) return null;

  return (
    <Dialog
      open={Boolean(order)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            Void Order
          </DialogTitle>
          <DialogDescription>
            Voiding marks this receipt as cancelled, restores all sold item
            stock back to inventory, and records an audit entry.
          </DialogDescription>
        </DialogHeader>

        <VoidOrderForm key={order.id} order={order} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}
