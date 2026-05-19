"use client";

/**
 * ScrubberHeader (DASH-01) — sticky header bar that orchestrates the /now cursor.
 *
 * Composes 5 sub-components + datetime picker:
 *   [UnitSegmented] [←] [→] [Play/Pause]   <CursorDisplay (datetime picker)>   [Now]
 *
 * Reads cursor state from CursorContext via useCursor().
 *
 * Global keyboard handler (active only when no <input>/<textarea>/<select>/contenteditable
 * has focus — matches RESEARCH.md §"Pitfall 3"):
 *   ←  step backward by current unit
 *   →  step forward by current unit
 *   Space  toggle play/pause (preventDefault to suppress page scroll)
 *   N / n  reset cursor to now
 *
 * UI-SPEC §"Scrubber bar" — sticky top-0 z-40, bg-background-primary, border-b-4.
 */

import { useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { useCursor } from "@/app/(app)/now/CursorContext";

import { CursorDisplay } from "./CursorDisplay";
import { DateTimePickerPopover } from "./DateTimePickerPopover";
import { NowButton } from "./NowButton";
import { PlayPauseButton } from "./PlayPauseButton";
import { UnitSegmented } from "./UnitSegmented";

type TickSpeed = "1h" | "1d" | "1w";
type Unit = "hour" | "day" | "week";

function unitOf(tickSpeed: TickSpeed): Unit {
  return tickSpeed === "1h" ? "hour" : tickSpeed === "1d" ? "day" : "week";
}

function isAtNow(cursorUTC: string): boolean {
  return Math.abs(Date.now() - new Date(cursorUTC).getTime()) < 60_000;
}

export function ScrubberHeader() {
  const {
    cursorUTC,
    isPlaying,
    tickSpeed,
    step,
    jumpTo,
    resetToNow,
    togglePlay,
    setTickSpeed,
  } = useCursor();

  // Global keyboard handler. Bails when an input-like element has focus so the
  // shortcuts don't intercept typing in datetime picker / future text fields.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = document.activeElement as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.tagName === "SELECT" ||
          t.getAttribute("contenteditable") === "true")
      ) {
        return;
      }
      const unit = unitOf(tickSpeed);
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        step(-1, unit);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        step(+1, unit);
      } else if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        resetToNow();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tickSpeed, step, togglePlay, resetToNow]);

  const unit = unitOf(tickSpeed);
  const atNow = isAtNow(cursorUTC);

  return (
    // Layout: on md+ this is a single row [controls] [cursor] [Now]. On
    // mobile we let it wrap — controls and Now stay on the first row, the
    // cursor display flows to a second full-width row via basis-full.
    <header className="sticky top-0 z-40 bg-background-primary border-b-4 border-border-black flex flex-wrap items-center gap-2 px-3 py-2 md:flex-nowrap md:gap-4 md:justify-between md:px-6 md:py-3">
      <div className="flex items-center gap-2 order-1">
        <UnitSegmented value={tickSpeed} onChange={setTickSpeed} />

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => step(-1, unit)}
                aria-label={`Step backward one ${unit}`}
                className="border-2"
              >
                <ChevronLeft />
              </Button>
            </TooltipTrigger>
            <TooltipContent>← Step back</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => step(+1, unit)}
                aria-label={`Step forward one ${unit}`}
                className="border-2"
              >
                <ChevronRight />
              </Button>
            </TooltipTrigger>
            <TooltipContent>→ Step forward</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <PlayPauseButton
          isPlaying={isPlaying}
          onToggle={togglePlay}
          tickSpeed={tickSpeed}
        />
      </div>

      <div className="flex w-full basis-full justify-center min-w-0 order-3 md:flex-1 md:basis-0 md:order-2 md:w-auto">
        <DateTimePickerPopover value={cursorUTC} onApply={jumpTo}>
          <CursorDisplay cursorUTC={cursorUTC} />
        </DateTimePickerPopover>
      </div>

      <div className="flex items-center order-2 ml-auto md:order-3 md:ml-0">
        <NowButton isAtNow={atNow} onClick={resetToNow} />
      </div>
    </header>
  );
}

// Default export to match the test contract (`import ScrubberHeader from ...`).
// Named export preserved for callers that import by name.
export default ScrubberHeader;
