"use client";

/**
 * Clickable cursor timestamp display.
 * Renders localized timestamp via luxon; appends `· now` when within 1 minute of present.
 * Display typography per UI-SPEC §Typography (28px, weight 700, Space Grotesk, tabular-nums).
 *
 * Click → opens datetime picker popover (parent owns popover state via wrapping
 * component / Radix Popover trigger). data-testid contract from plan 11-03.
 */

import { forwardRef, useEffect, useState } from "react";
import { DateTime } from "luxon";

type Props = {
  cursorUTC: string;
  onClick?: () => void;
  ariaExpanded?: boolean;
};

function isWithinOneMinute(cursorUTC: string): boolean {
  return Math.abs(Date.now() - new Date(cursorUTC).getTime()) < 60_000;
}

export const CursorDisplay = forwardRef<HTMLButtonElement, Props>(
  function CursorDisplay({ cursorUTC, onClick, ariaExpanded, ...rest }, ref) {
    // Hydration safety: server has no `Intl` user zone and `Date.now()` ≠
    // client's `Date.now()`. To keep the React tree structurally identical
    // between SSR and the client's first paint (Radix Popover assigns
    // aria-controls ids based on tree position — any structural drift here
    // cascades into every popover further down the dashboard) we always
    // render the same shape: UTC time + hidden "· now" span. After mount we
    // swap to the local zone and reveal "· now" if the cursor is at present.
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);

    const localZone =
      mounted && typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : "UTC";
    const dt = DateTime.fromISO(cursorUTC, { zone: "utc" }).setZone(localZone);
    // Two formats — mobile drops the year and uses the short timezone code
    // (e.g. "May 7 · 6:30 PM EDT") so the trigger doesn't overflow narrow
    // viewports. Desktop keeps the full format. Both spans are always in the
    // DOM; CSS media queries pick which is visible (keeps tree shape stable
    // for hydration).
    const formattedShort = dt.isValid
      ? dt.toFormat("MMM d · h:mm a ZZZ")
      : cursorUTC;
    const formattedLong = dt.isValid
      ? dt.toFormat("MMM d, yyyy · h:mm a ZZZZ")
      : cursorUTC;
    const atNow = mounted && isWithinOneMinute(cursorUTC);
    const isoForA11y = dt.isValid ? dt.toISO() : cursorUTC;

    return (
      <button
        ref={ref}
        type="button"
        onClick={onClick}
        aria-haspopup="dialog"
        aria-expanded={ariaExpanded ?? false}
        aria-label={`Pick date and time. Current cursor: ${isoForA11y}`}
        data-testid="cursor-display"
        data-cursor-utc={cursorUTC}
        className="inline-flex items-baseline cursor-pointer hover:border-b-2 hover:border-border-black text-text-primary text-lg sm:text-2xl md:text-[28px] font-bold tabular-nums leading-tight font-[family-name:var(--font-space-grotesk)] whitespace-nowrap"
        {...rest}
      >
        {/* Text content differs by timezone post-mount; suppress the warning
            for that transition (only affects the text node, not the tree). */}
        <span suppressHydrationWarning className="md:hidden">{formattedShort}</span>
        <span suppressHydrationWarning className="hidden md:inline">{formattedLong}</span>
        <span
          className="text-text-secondary text-xs md:text-base font-medium ml-2"
          style={atNow ? undefined : { display: "none" }}
        >
          · now
        </span>
      </button>
    );
  },
);
