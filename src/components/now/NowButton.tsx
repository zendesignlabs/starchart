"use client";

/**
 * Reset-to-now button.
 * Two visual states (UI-SPEC §"'Now' button states"):
 *   - At-now: Button variant="outline" size="sm", no shadow, no glow.
 *   - Away-from-now: bg-accent-yellow + 4px hard shadow (the glow IS the fill flip).
 * Tooltip: `N — Reset to now`.
 */

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type Props = {
  isAtNow: boolean;
  onClick: () => void;
};

export function NowButton({ isAtNow, onClick }: Props) {
  const ariaLabel = "Reset cursor to current moment";

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {isAtNow ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClick}
              aria-label={ariaLabel}
              className="min-h-[44px] md:min-h-0"
            >
              Now
            </Button>
          ) : (
            <button
              type="button"
              onClick={onClick}
              aria-label={ariaLabel}
              className="bg-accent-yellow text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] px-3 py-1.5 text-xs font-bold uppercase tracking-wider hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all min-h-[44px] md:min-h-0"
            >
              Now
            </button>
          )}
        </TooltipTrigger>
        <TooltipContent>N — Reset to now</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
