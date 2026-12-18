"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import {
  eachMonthOfInterval,
  eachYearOfInterval,
  endOfYear,
  format,
  isAfter,
  isBefore,
  startOfYear,
} from "date-fns";
import { CalendarIcon, ChevronDownIcon } from "lucide-react";
import type { CaptionLabelProps, MonthGridProps } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

interface YearViewContextValue {
  isYearView: boolean;
  setIsYearView: (value: boolean | ((prev: boolean) => boolean)) => void;
  selectedYear: number | null;
  setSelectedYear: (year: number | null) => void;
  currentMonth: number;
  currentYear: number;
  years: readonly Date[];
  startDate: Date;
  endDate: Date;
  onMonthSelect: (month: Date) => void;
}

const YearViewContext = createContext<YearViewContextValue | null>(null);

function parseIsoDateLocal(iso: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
  const [year, month, day] = iso.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return undefined;
  }
  return parsed;
}

function YearViewCaptionLabel({
  children,
}: CaptionLabelProps & HTMLAttributes<HTMLSpanElement>) {
  const ctx = useContext(YearViewContext);
  if (!ctx) return <span>{children}</span>;

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      data-state={ctx.isYearView ? "open" : "closed"}
      onClick={() => {
        ctx.setIsYearView((prev) => {
          const next = !prev;
          if (!next) ctx.setSelectedYear(null);
          return next;
        });
      }}
      className="data-[state=open]:text-muted-foreground/80 -ms-2 flex items-center gap-1.5 text-sm font-medium text-foreground hover:bg-secondary [&[data-state=open]>svg]:rotate-180"
    >
      {children}
      <ChevronDownIcon
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground/80 transition-transform duration-200"
      />
    </Button>
  );
}

function YearViewMonthGrid({
  className,
  children,
}: MonthGridProps & { children?: ReactNode }) {
  const ctx = useContext(YearViewContext);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ctx?.isYearView && scrollAreaRef.current) {
      const activeElement = scrollAreaRef.current.querySelector(
        "[data-active='true']",
      ) as HTMLElement | null;

      if (activeElement) {
        activeElement.scrollIntoView({ block: "center" });
      }
    }
  }, [ctx?.isYearView, ctx?.selectedYear]);

  if (!ctx) {
    return <table className={className}>{children}</table>;
  }

  return (
    <div className="relative">
      <table className={className}>{children}</table>
      {ctx.isYearView ? (
        <div className="absolute inset-0 z-20 -m-2 bg-popover">
          <div className="h-full" ref={scrollAreaRef}>
            <ScrollArea className="h-full">
              <div className="px-3 pt-1 pb-3">
                {ctx.selectedYear === null ? (
                  <div className="grid grid-cols-4 gap-2">
                    {ctx.years.map((yearDate) => {
                      const yearNumber = yearDate.getFullYear();
                      const isCurrent = yearNumber === ctx.currentYear;
                      return (
                        <Button
                          key={yearNumber}
                          type="button"
                          variant={isCurrent ? "default" : "outline"}
                          size="sm"
                          className="h-8 font-mono text-xs tabular-nums"
                          data-active={isCurrent}
                          onClick={() => ctx.setSelectedYear(yearNumber)}
                        >
                          {yearNumber}
                        </Button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="px-2 font-mono text-xs tabular-nums"
                        onClick={() => ctx.setSelectedYear(null)}
                      >
                        <ChevronDownIcon
                          aria-hidden="true"
                          className="mr-1 size-4 rotate-90"
                        />
                        {ctx.selectedYear}
                      </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {eachMonthOfInterval({
                        start: startOfYear(new Date(ctx.selectedYear, 0)),
                        end: endOfYear(new Date(ctx.selectedYear, 0)),
                      }).map((monthDate) => {
                        const isCurrent =
                          monthDate.getMonth() === ctx.currentMonth &&
                          ctx.selectedYear === ctx.currentYear;

                        const isDisabled =
                          isBefore(monthDate, startOfYear(ctx.startDate)) ||
                          isAfter(monthDate, endOfYear(ctx.endDate));

                        return (
                          <Button
                            key={monthDate.getTime()}
                            type="button"
                            variant={isCurrent ? "default" : "outline"}
                            size="sm"
                            className="h-8 text-xs"
                            data-active={isCurrent}
                            disabled={isDisabled}
                            onClick={() => ctx.onMonthSelect(monthDate)}
                          >
                            {format(monthDate, "MMM")}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const CALENDAR_COMPONENTS = {
  CaptionLabel: YearViewCaptionLabel,
  MonthGrid: YearViewMonthGrid,
} as const;

interface DatePickerProps {
  value: string;
  onChange: (isoDate: string) => void;
  ariaLabel: string;
  placeholder?: string;
  align?: "start" | "center" | "end";
  className?: string;
}

/**
 * Date picker with Year -> Month drill-down caption (reUI c-calendar-26)
 * sized to match Love Cee's compact h-11 date-range bar inputs.
 */
export function DatePicker({
  value,
  onChange,
  ariaLabel,
  placeholder = "mm/dd/yyyy",
  align = "start",
  className,
}: DatePickerProps) {
  const selectedDate = useMemo(() => parseIsoDateLocal(value), [value]);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Date>(() => selectedDate ?? new Date());
  const [isYearView, setIsYearView] = useState(false);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  const { startDate, endDate, years } = useMemo(() => {
    const baseYear = new Date().getFullYear();
    const start = startOfYear(new Date(baseYear - 10, 0));
    const end = endOfYear(new Date(baseYear + 10, 11));
    return {
      startDate: start,
      endDate: end,
      years: eachYearOfInterval({ start, end }),
    };
  }, []);

  const yearViewContextValue = useMemo<YearViewContextValue>(
    () => ({
      isYearView,
      setIsYearView,
      selectedYear,
      setSelectedYear,
      currentMonth: month.getMonth(),
      currentYear: month.getFullYear(),
      years,
      startDate,
      endDate,
      onMonthSelect: (selectedMonth: Date) => {
        setMonth(selectedMonth);
        setIsYearView(false);
        setSelectedYear(null);
      },
    }),
    [isYearView, selectedYear, month, years, startDate, endDate],
  );

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setMonth(selectedDate ?? new Date());
    } else {
      setIsYearView(false);
      setSelectedYear(null);
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            aria-label={ariaLabel}
            className={cn(
              "group/pick-date h-11 w-38 justify-between border-input bg-card px-3 font-mono text-xs font-normal tabular-nums hover:bg-secondary/60",
              className,
            )}
          />
        }
      >
        <span
          className={cn(
            "truncate",
            selectedDate ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {selectedDate ? format(selectedDate, "MM/dd/yyyy") : placeholder}
        </span>
        <CalendarIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground/80 transition-colors group-hover/pick-date:text-foreground"
        />
      </PopoverTrigger>

      <PopoverContent align={align} className="w-auto p-0">
        <YearViewContext.Provider value={yearViewContextValue}>
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={(nextDate) => {
              onChange(nextDate ? format(nextDate, "yyyy-MM-dd") : "");
              setOpen(false);
              setIsYearView(false);
              setSelectedYear(null);
            }}
            month={month}
            onMonthChange={setMonth}
            startMonth={startDate}
            endMonth={endDate}
            className="p-3 [--cell-size:--spacing(8)]"
            classNames={{
              month_caption: "flex h-(--cell-size) w-full items-center justify-start px-0",
              nav: "pointer-events-none absolute inset-x-0 top-0 flex w-full items-center justify-end gap-1 [&>button]:pointer-events-auto",
            }}
            components={CALENDAR_COMPONENTS}
          />
        </YearViewContext.Provider>
      </PopoverContent>
    </Popover>
  );
}
