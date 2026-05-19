import { Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { TransitsBlockView } from "./TransitsBlockView";

/**
 * /transits — moment-bound static block (Pattern 2).
 *
 * Renders a frozen chart-wheel SVG (string) baked at insertion time. The
 * NodeView is purely presentational and MUST NOT call fetch on render — the
 * Pattern 2 enforcement test (src/__tests__/lib/pattern-2-enforcement.test.ts)
 * will fail any future change introducing useEffect+fetch here.
 *
 * @see .planning/phases/10-editor-macros/10-RESEARCH.md §"Pattern 1: Static Macro"
 */
export const TransitsBlock = Node.create({
  name: "transitsBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      momentUTC: { default: null },

      // IANA timezone identifier captured at insertion time (e.g., "America/New_York").
      // Anchors the displayed moment to the writer's local zone so a published
      // reader sees the moment as the writer experienced it. null → UTC.
      timezone: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-timezone"),
        renderHTML: (attrs) =>
          attrs.timezone ? { "data-timezone": attrs.timezone } : {},
      },

      // location is { lat, lng, name } — JSON-serialized for HTML clipboard roundtrip
      location: {
        default: null,
        parseHTML: (el) => {
          const raw = el.getAttribute("data-location");
          return raw ? JSON.parse(raw) : null;
        },
        renderHTML: (attrs) =>
          attrs.location ? { "data-location": JSON.stringify(attrs.location) } : {},
      },

      // FROZEN chart-wheel SVG markup (full <svg>...</svg> string).
      // Stored on a data-attr so HTML clipboard roundtrip preserves it.
      svg: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-svg"),
        renderHTML: (attrs) => (attrs.svg ? { "data-svg": attrs.svg } : {}),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-transits-block]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-transits-block": "", ...HTMLAttributes }];
  },

  addNodeView() {
    return ReactNodeViewRenderer(TransitsBlockView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement;
        const tag = target?.tagName?.toLowerCase();
        if (tag === "button") return true;
        return false;
      },
    });
  },
});
