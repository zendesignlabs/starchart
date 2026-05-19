import { Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { LunationBlockView } from "./LunationBlockView";

/**
 * /lunation — moment-bound static block (Pattern 2).
 *
 * Inserted via `editor.commands.insertContent({ type: "lunationBlock", attrs })`
 * with the lunation cycle anchors already frozen in attrs.data
 * ({ previousNew, nextFull, nextNew, currentPhase }). Reads attrs only;
 * the NodeView MUST NOT call fetch on render — see Pattern 2 enforcement
 * test at src/__tests__/lib/pattern-2-enforcement.test.ts.
 *
 * @see .planning/phases/10-editor-macros/10-RESEARCH.md §"Pattern 1: Static Macro"
 */
export const LunationBlock = Node.create({
  name: "lunationBlock",
  group: "block",
  atom: true, // non-splittable; data lives in attrs
  draggable: true,

  addAttributes() {
    return {
      momentUTC: { default: null },

      // IANA timezone identifier captured at insertion time (e.g., "America/New_York").
      // Anchors lunation event times to the writer's local zone so a published reader
      // sees the moment as the writer experienced it. Backward-compat: null → UTC.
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

      // FROZEN cycle anchors: { previousNew, nextFull, nextNew, currentPhase }
      data: {
        default: null,
        parseHTML: (el) => {
          const raw = el.getAttribute("data-cached");
          return raw ? JSON.parse(raw) : null;
        },
        renderHTML: (attrs) =>
          attrs.data ? { "data-cached": JSON.stringify(attrs.data) } : {},
      },

      // displayConfig: { cycleAnchor: "current" | "lastNew" | "nextFull" | "nextNew" | "all" }
      displayConfig: {
        default: null,
        parseHTML: (el) => {
          const raw = el.getAttribute("data-display-config");
          return raw ? JSON.parse(raw) : null;
        },
        renderHTML: (attrs) =>
          attrs.displayConfig
            ? { "data-display-config": JSON.stringify(attrs.displayConfig) }
            : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-lunation-block]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-lunation-block": "", ...HTMLAttributes }];
  },

  // Static block: NodeView ONLY for React rendering glue. Pattern 2 enforces
  // that LunationBlockView contains NO useEffect+fetch — see pattern-2-enforcement.test.ts.
  addNodeView() {
    return ReactNodeViewRenderer(LunationBlockView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement;
        const tag = target?.tagName?.toLowerCase();
        if (tag === "button") return true;
        return false;
      },
    });
  },
});
