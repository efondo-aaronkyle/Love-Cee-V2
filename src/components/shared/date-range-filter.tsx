"use client";

import { getTodayBusinessDate, shiftBusinessDate } from "@/lib/date-range";
import { cn } from "@/lib/utils";
import { DatePicker } from "./date-picker";

export interface DateRangeValue {
  from: string;
  to: string;
}

type PresetKey = "today" | "7d" | "30d" | "all";

interface DateRangeFilterProps {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
}

function getPresetRange(preset: PresetKey): DateRangeValue {
  const today = getTodayBusinessDate();
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "7d":
      return { from: shiftBusinessDate(today, -6), to: today };
    case "30d":
      return { from: shiftBusinessDate(today, -29), to: today };
    case "all":
      return { from: "", to: "" };
  }
}

function detectActivePreset(value: DateRangeValue): PresetKey | null {
  if (!value.from && !value.to) return "all";
  const today = getTodayBusinessDate();
  if (value.from === today && value.to === today) return "today";
  if (value.from === shiftBusinessDate(today, -6) && value.to === today) {
    return "7d";
  }
  if (value.from === shiftBusinessDate(today, -29) && value.to === today) {
    return "30d";
  }
  return null;
}

const PRESETS: readonly { key: PresetKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "all", label: "All Time" },
];

export function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  const activePreset = detectActivePreset(value);

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <div
        className="inline-flex rounded-lg border border-border bg-card p-1"
        role="group"
        aria-label="Date range presets"
      >
        {PRESETS.map((preset) => {
          const isActive = activePreset === preset.key;
          return (
            <button
              key={preset.key}
              type="button"
              onClick={() => onChange(getPresetRange(preset.key))}
              className={cn(
                "min-h-9 rounded-md px-3 text-xs font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground hover:bg-secondary",
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5">
        <DatePicker
          ariaLabel="Start date"
          value={value.from}
          onChange={(from) => onChange({ ...value, from })}
          align="start"
        />
        <span className="text-xs text-muted-foreground">to</span>
        <DatePicker
          ariaLabel="End date"
          value={value.to}
          onChange={(to) => onChange({ ...value, to })}
          align="end"
        />
      </div>
    </div>
  );
}
