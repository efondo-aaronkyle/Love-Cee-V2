"use client";

import { useState } from "react";
import {
  BellRing,
  CalendarPlus,
  ChefHat,
  Loader2,
  Save,
  Store,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { TimePicker } from "@/components/reui/time-picker";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  useCreateSchedule,
  useUpdateSchedule,
} from "@/features/schedules/hooks/use-schedules";
import {
  REMIND_BEFORE_OPTIONS,
  SCHEDULE_EVENT_TYPE_META,
} from "@/features/schedules/lib/format";
import {
  createScheduleSchema,
  scheduleEventTypes,
  type ScheduleEventType,
} from "@/features/schedules/schemas";
import type { ScheduleItem } from "@/features/schedules/types";
import { ApiClientError } from "@/lib/api-client";
import { getTodayBusinessDate } from "@/lib/date-range";
import { cn } from "@/lib/utils";
import type { ScheduleOrderPayload } from "@/server/db/schema/schedules";
import { DeliveryOrderSection } from "./delivery-order-section";

const EVENT_TYPE_ICONS: Record<ScheduleEventType, typeof Truck> = {
  delivery: Truck,
  booth: Store,
  prep: ChefHat,
  other: BellRing,
};

interface ScheduleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule?: ScheduleItem | null;
  defaultDate?: string;
}

function ScheduleFormBody({
  schedule,
  defaultDate,
  onClose,
}: {
  schedule?: ScheduleItem | null;
  defaultDate?: string;
  onClose: () => void;
}) {
  const isEditing = Boolean(schedule);
  const createMutation = useCreateSchedule();
  const updateMutation = useUpdateSchedule();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const [eventType, setEventType] = useState<ScheduleEventType>(
    schedule?.eventType ?? "delivery",
  );
  const [title, setTitle] = useState(schedule?.title ?? "");
  const [scheduledDate, setScheduledDate] = useState(
    schedule?.scheduledDate ?? (defaultDate || getTodayBusinessDate()),
  );
  const [startTime, setStartTime] = useState(schedule?.startTime ?? "");
  const [endTime, setEndTime] = useState(schedule?.endTime ?? "");
  const [location, setLocation] = useState(schedule?.location ?? "");
  const [contactName, setContactName] = useState(schedule?.contactName ?? "");
  const [remindBeforeHours, setRemindBeforeHours] = useState<string>(
    String(schedule?.remindBeforeHours ?? 24),
  );
  const [notes, setNotes] = useState(schedule?.notes ?? "");
  const [orderPayload, setOrderPayload] =
    useState<ScheduleOrderPayload | null>(schedule?.orderPayload ?? null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedRemindLabel =
    REMIND_BEFORE_OPTIONS.find((opt) => String(opt.hours) === remindBeforeHours)
      ?.label ?? "1 day before";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const payload = {
      title: title.trim(),
      eventType,
      scheduledDate,
      startTime: startTime.trim() || null,
      endTime: endTime.trim() || null,
      location: location.trim() || null,
      contactName: contactName.trim() || null,
      notes: notes.trim() || null,
      remindBeforeHours: Number(remindBeforeHours),
      status: schedule?.status ?? "upcoming",
      orderPayload: eventType === "delivery" ? orderPayload : null,
    };

    const parsed = createScheduleSchema.safeParse(payload);
    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Please check the schedule details.",
      );
      return;
    }

    try {
      if (isEditing && schedule) {
        await updateMutation.mutateAsync({
          id: schedule.id,
          input: parsed.data,
        });
        toast.success(`Updated "${parsed.data.title}"`);
      } else {
        await createMutation.mutateAsync(parsed.data);
        toast.success(`Scheduled "${parsed.data.title}"`);
      }
      onClose();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Could not save schedule. Please try again.");
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
      <DialogBody className="max-h-[72vh] space-y-3.5 py-0.5">
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        ) : null}

        {/* Event Type */}
        <div className="space-y-1.5">
          <Label>What are you scheduling?</Label>
          <div
            className="grid grid-cols-2 gap-2"
            role="radiogroup"
            aria-label="Schedule type"
          >
            {scheduleEventTypes.map((type) => {
              const Icon = EVENT_TYPE_ICONS[type];
              const meta = SCHEDULE_EVENT_TYPE_META[type];
              const active = eventType === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setEventType(type)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors",
                    active
                      ? "border-primary bg-primary/10 text-primary shadow-2xs"
                      : "border-border bg-background text-foreground hover:bg-secondary",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-md",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-muted-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 leading-tight">
                    <span className="block text-sm font-semibold">
                      {meta.label}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {meta.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Event Name */}
        <div className="space-y-1.5">
          <Label htmlFor="schedule-title">Event Name</Label>
          <Input
            id="schedule-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={
              eventType === "delivery"
                ? "e.g. Cookie Box Delivery — 2 Boxes of 6"
                : eventType === "booth"
                  ? "e.g. Weekend Pop-Up Booth at BGC"
                  : eventType === "prep"
                    ? "e.g. Morning Cookie Dough Prep"
                    : "e.g. Pick up cookie boxes & ribbons"
            }
            className="h-10 bg-background"
            required
          />
        </div>

        {/* Date & Reminder */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Date</Label>
            <DatePicker
              value={scheduledDate}
              onChange={(nextDate) => {
                if (nextDate) setScheduledDate(nextDate);
              }}
              ariaLabel="Scheduled date"
              className="h-10 w-full bg-background"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Remind Me</Label>
            <Select
              value={remindBeforeHours}
              onValueChange={(value) => {
                if (value) setRemindBeforeHours(value);
              }}
            >
              <SelectTrigger
                aria-label="Reminder timing"
                className="h-10 w-full bg-background"
              >
                <SelectValue>{selectedRemindLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {REMIND_BEFORE_OPTIONS.map((option) => (
                  <SelectItem key={option.hours} value={String(option.hours)}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Time Range */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="schedule-start-time">Start Time (Optional)</Label>
            <TimePicker
              id="schedule-start-time"
              hourCycle={12}
              granularity="minute"
              value={startTime || null}
              onValueChange={(next) => setStartTime(next ?? "")}
              placeholder="Select start time"
              className="h-10 w-full bg-background font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="schedule-end-time">End Time (Optional)</Label>
            <TimePicker
              id="schedule-end-time"
              hourCycle={12}
              granularity="minute"
              value={endTime || null}
              onValueChange={(next) => setEndTime(next ?? "")}
              placeholder="Select end time"
              className="h-10 w-full bg-background font-mono text-xs"
            />
          </div>
        </div>

        {/* Location & Contact */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="schedule-location">Place / Address (Optional)</Label>
            <Input
              id="schedule-location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder={
                eventType === "delivery"
                  ? "e.g. Makati delivery address"
                  : eventType === "booth"
                    ? "e.g. BGC High Street"
                    : "e.g. Love Cee Kitchen"
              }
              className="h-10 bg-background"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="schedule-contact">
              Customer / Contact (Optional)
            </Label>
            <Input
              id="schedule-contact"
              value={contactName}
              onChange={(event) => setContactName(event.target.value)}
              placeholder="e.g. Maria Santos"
              className="h-10 bg-background"
            />
          </div>
        </div>

        {/* Delivery Order Items & Payment (Delivery Only) */}
        {eventType === "delivery" ? (
          <DeliveryOrderSection
            value={orderPayload}
            onChange={setOrderPayload}
            lockedReceiptNumber={schedule?.linkedOrderReceiptNumber}
            lockedTotalCents={schedule?.linkedOrderTotalCents}
          />
        ) : null}

        {/* Notes */}
        <div className="space-y-1.5">
          <Label htmlFor="schedule-notes">Notes (Optional)</Label>
          <Textarea
            id="schedule-notes"
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Cookie flavors, box count, rider notes, or booth checklist..."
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
              <CalendarPlus className="size-4" />
            )
          }
          className="h-11 w-full px-5 sm:flex-1"
        >
          {isPending
            ? "Saving…"
            : isEditing
              ? "Save Changes"
              : "Add Schedule"}
        </InteractiveHoverButton>
      </DialogFooter>
    </form>
  );
}

export function ScheduleFormDialog({
  open,
  onOpenChange,
  schedule,
  defaultDate,
}: ScheduleFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {schedule ? "Edit Schedule" : "Add Schedule"}
          </DialogTitle>
          <DialogDescription>
            {schedule
              ? "Change the date, time, address, or reminder below."
              : "Add a delivery, booth event, baking day, or shop reminder."}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <ScheduleFormBody
            key={schedule?.id ?? `new-${defaultDate ?? "today"}`}
            schedule={schedule}
            defaultDate={defaultDate}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
