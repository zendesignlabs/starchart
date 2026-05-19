"use client";

/**
 * Play/pause toggle.
 * aria-pressed reflects isPlaying; aria-label and tooltip change with state.
 * UI-SPEC §"Play button" / §"Pause button".
 */

import { Pause, Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type TickSpeed = "1h" | "1d" | "1w";

type Props = {
  isPlaying: boolean;
  onToggle: () => void;
  tickSpeed: TickSpeed;
};

export function PlayPauseButton({ isPlaying, onToggle, tickSpeed }: Props) {
  const ariaLabel = isPlaying
    ? "Pause"
    : `Play. Auto-advance cursor at ${tickSpeed} per tick`;
  const tooltipCopy = isPlaying ? "Space — Pause" : "Space — Play";

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onToggle}
            aria-pressed={isPlaying}
            aria-label={ariaLabel}
            className="border-2"
          >
            {isPlaying ? <Pause /> : <Play />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{tooltipCopy}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
