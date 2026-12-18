"use client";

import type { LucideIcon } from "lucide-react";
import { CircleAlert, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  icon?: LucideIcon;
  isPending?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  icon: Icon = CircleAlert,
  isPending = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="sm:max-w-md">
        <div className="flex items-start gap-3.5 py-1">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Icon className="size-5" aria-hidden="true" />
          </div>
          <div className="flex flex-col justify-center gap-1">
            <AlertDialogTitle className="font-heading text-base font-semibold text-foreground">
              {title}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground">
              {description}
            </AlertDialogDescription>
          </div>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel
            disabled={isPending}
            className="h-11 w-full px-5 sm:flex-1"
          >
            {cancelLabel}
          </AlertDialogCancel>
          <InteractiveHoverButton
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            icon={
              isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Icon className="size-4" />
              )
            }
            className="h-11 w-full px-5 sm:flex-1"
          >
            {isPending ? "Working…" : confirmLabel}
          </InteractiveHoverButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
