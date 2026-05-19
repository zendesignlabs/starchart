"use client";

import { useEffect, useState } from "react";

/**
 * Mounted on published reports/writings to give end-readers a hover label
 * on planet glyphs in any embedded chart SVG. Delegated pointer events on
 * the document — walks up from the event target to find a `<g>` whose id
 * contains "-planets-" (astrochart pattern, e.g.
 * `paper-astrology-radix-planets-Sun`) and reads the trailing segment as
 * the planet name.
 *
 * Uses `pointerover` / `pointerout` (not `mousemove`) so the tooltip:
 *   - shows the moment the cursor enters a planet glyph (no mousemove
 *     spam needed)
 *   - hides on hover-out (desktop) AND on tap-outside (touch — `mousemove`
 *     doesn't fire after a touch lift, which previously made the tooltip
 *     stick on iOS).
 */
export function ChartTooltipsClient() {
  const [state, setState] = useState<{ x: number; y: number; label: string } | null>(null);

  useEffect(() => {
    function findPlanetGroup(target: EventTarget | null): { name: string; el: Element } | null {
      let el = target as Element | null;
      while (el) {
        const id = el.getAttribute?.("id") ?? "";
        if (id.includes("-planets-")) {
          const name = id.slice(id.lastIndexOf("-") + 1);
          if (name) return { name, el };
        }
        el = el.parentElement;
      }
      return null;
    }

    function labelFor(name: string): string {
      if (name === "NNode") return "North Node";
      if (name === "SNode") return "South Node";
      return name;
    }

    function onOver(e: PointerEvent) {
      const hit = findPlanetGroup(e.target);
      if (!hit) return;
      setState({ x: e.clientX, y: e.clientY, label: labelFor(hit.name) });
    }

    function onOut(e: PointerEvent) {
      const from = findPlanetGroup(e.target);
      const to = findPlanetGroup(e.relatedTarget);
      // Only hide when leaving the planet group entirely (not when moving
      // between sibling paths inside the same glyph).
      if (from && (!to || to.el !== from.el)) {
        setState(null);
      }
    }

    function onMove(e: PointerEvent) {
      // Track cursor position only while a tooltip is already showing —
      // this is the hover-follow update; mounting the tooltip itself is
      // handled by `pointerover` so touch (which doesn't fire mousemove
      // after a touch lift) still works.
      setState((s) => {
        if (!s) return s;
        const hit = findPlanetGroup(e.target);
        if (!hit) return null;
        return { x: e.clientX, y: e.clientY, label: labelFor(hit.name) };
      });
    }

    function onTapOutside(e: PointerEvent) {
      // Touch: tap anywhere not on a planet → dismiss.
      if (!findPlanetGroup(e.target)) setState(null);
    }

    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerout", onOut);
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerdown", onTapOutside);
    return () => {
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerdown", onTapOutside);
    };
  }, []);

  if (!state) return null;
  return (
    <div
      style={{
        position: "fixed",
        left: state.x + 12,
        top: state.y + 12,
        pointerEvents: "none",
        background: "#0A0A0A",
        color: "#FAFAFA",
        fontSize: 12,
        fontWeight: 600,
        padding: "3px 8px",
        border: "2px solid #0A0A0A",
        boxShadow: "2px 2px 0px 0px rgba(10,10,10,1)",
        whiteSpace: "nowrap",
        zIndex: 1000,
      }}
    >
      {state.label}
    </div>
  );
}
