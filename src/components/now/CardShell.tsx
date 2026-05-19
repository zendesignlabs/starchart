"use client";

/**
 * CardShell — shared bordered-div primitive for /now dashboard cards.
 *
 * Locked geometry (UI-SPEC §"Card shell (CardShell)"):
 *   - border-4 black, cream fill, 4px hard shadow
 *   - p-6 (24px all sides), min-h-[280px] for stable cold-load row geometry
 *   - 12px uppercase tracking-wider title with border-b-4 underline
 *   - headerSlot positioned absolute top-4 right-4 (gear hook for plan 11-15)
 *   - isStale=true wraps body in opacity-70 (stale-fade during scrub)
 *   - group/card class enables child gear buttons to use group-hover/card:opacity-100
 */

import type { ReactNode } from "react";

type Props = {
  /** Card title, e.g. "SKY NOW" — rendered uppercase 12px tracking-wider. */
  title: string;
  /** Card body content (table, skeleton, error state, etc.). */
  children?: ReactNode;
  /** Slot for absolute-positioned header controls (gear button, etc.). */
  headerSlot?: ReactNode;
  /** True while a fetch is in flight after a cursor change — fades body to 70%. */
  isStale?: boolean;
  /** Additional className appended to the wrapper. */
  className?: string;
};

export function CardShell({
  title,
  children,
  headerSlot,
  isStale = false,
  className,
}: Props) {
  return (
    <div
      className={`group/card relative border-4 border-border-black bg-background-primary shadow-[4px_4px_0px_0px_#0A0A0A] p-6 min-h-[280px] ${className ?? ""}`}
    >
      <div className="flex items-baseline border-b-4 border-border-black pb-2 mb-4">
        <h2 className="text-xs font-bold uppercase tracking-wider">{title}</h2>
      </div>
      {headerSlot && (
        <div className="absolute top-4 right-4">{headerSlot}</div>
      )}
      <div
        className={
          isStale
            ? "opacity-70 transition-opacity duration-150 motion-safe:transition-opacity"
            : "transition-opacity duration-150 motion-safe:transition-opacity"
        }
        aria-busy={isStale}
      >
        {children}
      </div>
    </div>
  );
}
