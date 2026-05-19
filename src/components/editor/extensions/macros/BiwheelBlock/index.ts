import { Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { BiwheelBlockView } from "./BiwheelBlockView";

/**
 * /biwheel-transit — natal radix as inner frame, transits in outer ring.
 * Frozen-at-insertion SVG (Pattern 2) — no live fetch in the NodeView.
 */
export const BiwheelBlock = Node.create({
  name: "biwheelBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      personId: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-person-id"),
        renderHTML: (attrs) =>
          attrs.personId ? { "data-person-id": attrs.personId } : {},
      },
      personName: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-person-name"),
        renderHTML: (attrs) =>
          attrs.personName ? { "data-person-name": attrs.personName } : {},
      },
      label: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-label"),
        renderHTML: (attrs) =>
          attrs.label ? { "data-label": attrs.label } : {},
      },
      momentUTC: { default: null },
      timezone: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-timezone"),
        renderHTML: (attrs) =>
          attrs.timezone ? { "data-timezone": attrs.timezone } : {},
      },
      location: {
        default: null,
        parseHTML: (el) => {
          const raw = el.getAttribute("data-location");
          return raw ? JSON.parse(raw) : null;
        },
        renderHTML: (attrs) =>
          attrs.location ? { "data-location": JSON.stringify(attrs.location) } : {},
      },
      svg: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-svg"),
        renderHTML: (attrs) => (attrs.svg ? { "data-svg": attrs.svg } : {}),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-biwheel-block]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-biwheel-block": "", ...HTMLAttributes }];
  },

  addNodeView() {
    return ReactNodeViewRenderer(BiwheelBlockView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement;
        const tag = target?.tagName?.toLowerCase();
        if (tag === "button") return true;
        return false;
      },
    });
  },
});
