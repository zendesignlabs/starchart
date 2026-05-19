"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Hover tooltip for planet glyphs in chart SVGs. Native SVG `<title>` is
 * unreliable inside ProseMirror node views (TipTap's drag-handle and
 * selection layer intercept hover events), so we attach pointer listeners
 * on a delegated container and render our own tooltip element.
 *
 * Uses `pointerover` / `pointerout` (not `mousemove`) so the tooltip works
 * on touch devices too — `mousemove` doesn't fire after a touch lift, which
 * makes the tooltip stick on tap.
 *
 * Returns a *callback ref* (not a `RefObject`) so the listeners attach when
 * the actual DOM node mounts, even if the consumer renders a placeholder
 * first and conditionally swaps in the ref'd element later (e.g.
 * TransitChartCard, ChartBlockView). React calls the callback with the new
 * element on mount and `null` on unmount; we track that via state so the
 * effect re-runs when the element actually appears. JSX `ref={ref}` accepts
 * the callback identically to a RefObject.
 */
export function usePlanetHoverTooltip<T extends HTMLElement>(): {
  ref: (node: T | null) => void;
  tooltip: React.ReactNode;
} {
  const [root, setRoot] = useState<T | null>(null);
  const ref = useCallback((node: T | null) => setRoot(node), []);
  const [state, setState] = useState<{ x: number; y: number; label: string } | null>(null);

  useEffect(() => {
    if (!root) return;

    function findPlanetGroup(target: EventTarget | null): { name: string; el: Element } | null {
      let el = target as Element | null;
      while (el && el !== root) {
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

    function localCoords(e: PointerEvent): { x: number; y: number } {
      const r = root!.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function onOver(e: PointerEvent) {
      const hit = findPlanetGroup(e.target);
      if (!hit) return;
      const { x, y } = localCoords(e);
      setState({ x, y, label: labelFor(hit.name) });
    }

    function onOut(e: PointerEvent) {
      const from = findPlanetGroup(e.target);
      const to = findPlanetGroup(e.relatedTarget);
      if (from && (!to || to.el !== from.el)) setState(null);
    }

    function onMove(e: PointerEvent) {
      setState((s) => {
        if (!s) return s;
        const hit = findPlanetGroup(e.target);
        if (!hit) return null;
        const { x, y } = localCoords(e);
        return { x, y, label: labelFor(hit.name) };
      });
    }

    function onTapOutside(e: PointerEvent) {
      if (!findPlanetGroup(e.target)) setState(null);
    }

    root.addEventListener("pointerover", onOver);
    root.addEventListener("pointerout", onOut);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerdown", onTapOutside);
    return () => {
      root.removeEventListener("pointerover", onOver);
      root.removeEventListener("pointerout", onOut);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerdown", onTapOutside);
    };
  }, [root]);

  const tooltip = state ? (
    <div
      style={{
        position: "absolute",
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
        zIndex: 50,
      }}
    >
      {state.label}
    </div>
  ) : null;

  return { ref, tooltip };
}
