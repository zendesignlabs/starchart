"use client";

/**
 * Datetime picker popover.
 * Wraps Radix Popover. Body: native <input type="date"> + <input type="time">.
 * UI-SPEC §"Datetime picker popover" — locked geometry.
 *
 * Conversion: local datetime → UTC ISO via `new Date(`${date}T${time}`).toISOString()`.
 */

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { DateTime } from "luxon";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type Props = {
  /** Trigger element — typically <CursorDisplay /> */
  children: ReactNode;
  /** ISO string in UTC (the current cursor) */
  value: string;
  /** Called with new UTC ISO when user clicks Go */
  onApply: (utc: string) => void;
};

function splitLocal(valueUTC: string): { date: string; time: string } {
  const localZone =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "UTC";
  const dt = DateTime.fromISO(valueUTC, { zone: "utc" }).setZone(localZone);
  if (!dt.isValid) {
    return { date: "", time: "" };
  }
  return {
    date: dt.toFormat("yyyy-LL-dd"),
    time: dt.toFormat("HH:mm"),
  };
}

export function DateTimePickerPopover({ children, value, onApply }: Props) {
  const [open, setOpen] = useState(false);
  const initial = splitLocal(value);
  const [localDate, setLocalDate] = useState(initial.date);
  const [localTime, setLocalTime] = useState(initial.time);

  // Reset internal state when popover (re)opens or upstream value changes.
  useEffect(() => {
    if (open) {
      const split = splitLocal(value);
      setLocalDate(split.date);
      setLocalTime(split.time);
    }
  }, [open, value]);

  const handleGo = () => {
    if (!localDate || !localTime) {
      setOpen(false);
      return;
    }
    const local = new Date(`${localDate}T${localTime}`);
    if (Number.isNaN(local.getTime())) {
      setOpen(false);
      return;
    }
    onApply(local.toISOString());
    setOpen(false);
  };

  const handleCancel = () => setOpen(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align="center"
        sideOffset={8}
        className="z-50 min-w-[280px] p-4"
      >
        <div className="text-sm font-bold mb-3">Pick a moment</div>
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider">
            Date
            <input
              type="date"
              value={localDate}
              onChange={(e) => setLocalDate(e.target.value)}
              className="border-4 border-border-black px-3 py-2 text-base font-medium bg-background-primary outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wider">
            Time
            <input
              type="time"
              value={localTime}
              onChange={(e) => setLocalTime(e.target.value)}
              className="border-4 border-border-black px-3 py-2 text-base font-medium bg-background-primary outline-none"
            />
          </label>
        </div>
        <div className="flex flex-row gap-2 mt-4 justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCancel}
          >
            Cancel
          </Button>
          <Button type="button" variant="default" size="sm" onClick={handleGo}>
            Go
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
