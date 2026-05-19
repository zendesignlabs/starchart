"use client";

/**
 * AddCardButton — DASH-09 (Phase 11-15) restore affordance.
 *
 * Renders a `+ Add card` outline button at the bottom of the dashboard grid
 * ONLY when at least one card is hidden (`prefs.hidden.length >= 1`). When
 * zero cards are hidden, the component returns `null` so the page bottom
 * stays clean.
 *
 * Click → Radix Popover lists each hidden card as a full-width `Button
 * variant="ghost"` row. Click a row → restores the card by removing it
 * from `prefs.hidden` and persisting the new state. The popover closes
 * after a restore via controlled `open` state.
 *
 * Visual contract (UI-SPEC §"+ Add card button + popover"):
 *   - Position: centered below the grid, mt-6 (24px) top margin
 *   - Button: variant="outline" size="sm" with Plus lucide + "+ Add card" copy
 *   - Popover: same chrome as per-card settings popovers (border-4, 4px shadow,
 *     min-w-[240px] max-w-[320px], sideOffset 8, z-50)
 *   - Heading: "Hidden cards" (uppercase 12px tracking-wider mb-3)
 */

import { useState } from "react";
import { Plus } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { useDashboardPrefs } from "@/app/(app)/now/DashboardPreferencesContext";
import type { CardId } from "@/hooks/useDashboardPreferences";

const TITLES: Record<CardId, string> = {
  "sky-now": "Sky Now",
  "lunation-cycle": "Lunation Cycle",
  "active-aspects": "Active Aspects",
  "upcoming-markers": "Upcoming Markers",
};

export function AddCardButton() {
  const { prefs, persist } = useDashboardPrefs();
  const [open, setOpen] = useState(false);
  const hidden = prefs.hidden ?? [];

  // Visibility rule: only render when ≥1 card is hidden. Zero hidden cards
  // → return null so the bottom of the grid is empty (no orphaned button).
  if (hidden.length === 0) return null;

  const restore = (cardId: CardId) => {
    const next = {
      ...prefs,
      hidden: hidden.filter((c) => c !== cardId),
    };
    void persist(next);
    setOpen(false);
  };

  return (
    <div className="mt-6 flex justify-center">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            <Plus className="size-4 mr-1" />+ Add card
          </Button>
        </PopoverTrigger>
        <PopoverContent
          sideOffset={8}
          className="border-4 border-border-black bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A] p-4 min-w-[240px] max-w-[320px] z-50"
        >
          <h3 className="text-xs font-bold uppercase tracking-wider mb-3">
            Hidden cards
          </h3>
          <div className="flex flex-col gap-1">
            {hidden.map((cardId) => (
              <Button
                key={cardId}
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2"
                onClick={() => restore(cardId)}
              >
                <Plus className="size-4" />
                {TITLES[cardId]}
              </Button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
