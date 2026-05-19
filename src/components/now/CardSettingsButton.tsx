"use client";

/**
 * CardSettingsButton — DASH-09 (Phase 11-15).
 *
 * Gear-on-hover trigger that opens a per-card settings Radix Popover.
 * Replaces the four `*-gear-slot` stub divs that plans 11-11..14 left in
 * each card's headerSlot; the data-testid moves INTO this component's outer
 * wrapper so existing E2E selectors continue to resolve.
 *
 * Visual contract (UI-SPEC §"Gear button (CardSettingsButton)"):
 *   - 32x32 hit target wrapping a 16px lucide Settings glyph
 *   - opacity-0 by default → opacity-100 on parent's `group-hover/card`
 *   - touch fallback: opacity-1 under @media (hover: none)
 *   - hover treatment: bg-background-secondary border-2 border-border-black
 *   - focus ring: 4px accent-yellow outline at 2px offset
 *
 * Popover content (UI-SPEC §"Settings popover"):
 *   - border-4 border-border-black bg-background-primary
 *   - shadow-[4px_4px_0px_0px_#0A0A0A]
 *   - p-4, min-w-[240px] max-w-[320px]
 *   - sideOffset 8 from anchor
 *   - z-50 so popovers float above the z-40 sticky scrubber
 *
 * Radix Popover handles focus return to trigger on close, Esc-close,
 * outside-click close, and aria-haspopup/aria-expanded wiring — DO NOT
 * override the default `onOpenChange` behavior here.
 */

import { Settings } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { CardId } from "@/hooks/useDashboardPreferences";
import { CardSettingsPopover } from "@/components/now/CardSettingsPopover";

type Props = {
  cardId: CardId;
};

const TITLES: Record<CardId, string> = {
  "sky-now": "Sky Now",
  "lunation-cycle": "Lunation Cycle",
  "active-aspects": "Active Aspects",
  "upcoming-markers": "Upcoming Markers",
};

export function CardSettingsButton({ cardId }: Props) {
  const title = TITLES[cardId];
  // The data-testid wrapper preserves continuity with the gear-slot stubs
  // shipped by plans 11-11..14. E.g., for cardId="sky-now" the wrapper
  // renders data-testid="sky-now-gear-slot" — same selector tests already
  // expect.
  const slotTestId = `${cardId}-gear-slot`;

  return (
    <div data-testid={slotTestId}>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`${title} settings`}
            aria-haspopup="dialog"
            className="size-8 inline-flex items-center justify-center opacity-0 group-hover/card:opacity-100 [@media(hover:none)]:opacity-100 hover:bg-background-secondary hover:border-2 hover:border-border-black transition-opacity duration-150 motion-safe:transition-opacity focus-visible:outline-4 focus-visible:outline-accent-yellow focus-visible:outline-offset-2"
          >
            <Settings className="size-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          sideOffset={8}
          className="border-4 border-border-black bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A] p-4 min-w-[240px] max-w-[320px] z-50"
        >
          <CardSettingsPopover cardId={cardId} />
        </PopoverContent>
      </Popover>
    </div>
  );
}
