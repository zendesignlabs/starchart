"use client";

/**
 * CardError — error body for /now dashboard cards.
 *
 * Locked treatment per UI-SPEC §"Error state (CardError)":
 *   - h3 with role="alert" + text-destructive (#FF0000) at 20px Space Grotesk 700
 *   - p body at 16px Inter 500
 *   - Retry button: variant="outline" size="sm"
 *   - NO shadow on the error body wrapper; NO icon
 *
 * Caller passes UI-SPEC-locked copy strings as props (heading + body) so this
 * component is generic across all 4 cards in plans 11-11..14. Card title and
 * gear button stay visible — they live in CardShell, not here.
 */

import { Button } from "@/components/ui/button";

type Props = {
  heading: string;
  body: string;
  onRetry: () => void;
};

export function CardError({ heading, body, onRetry }: Props) {
  return (
    <div>
      <h3
        role="alert"
        className="text-[20px] font-bold text-destructive"
        style={{ fontFamily: "var(--font-space-grotesk)" }}
      >
        {heading}
      </h3>
      <p className="text-base font-medium mt-2">{body}</p>
      <Button
        variant="outline"
        size="sm"
        className="mt-4"
        onClick={onRetry}
      >
        Retry
      </Button>
    </div>
  );
}
