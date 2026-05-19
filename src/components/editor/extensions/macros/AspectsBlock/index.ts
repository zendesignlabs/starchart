import { Node } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { AspectsBlockView } from "./AspectsBlockView";

/**
 * /aspects — moment-bound static block (Pattern 2).
 *
 * Inserted via `editor.commands.insertContent({ type: "aspectsBlock", attrs })`
 * with the calculation result already in attrs.data.aspects. Reads frozen
 * aspects array; never re-fetches on render.
 *
 * @see .planning/phases/10-editor-macros/10-RESEARCH.md §"Pattern 1: Static Macro"
 */
export const AspectsBlock = Node.create({
  name: "aspectsBlock",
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

      location: {
        default: null,
        parseHTML: (el) => {
          const raw = el.getAttribute("data-location");
          return raw ? JSON.parse(raw) : null;
        },
        renderHTML: (attrs) =>
          attrs.location ? { "data-location": JSON.stringify(attrs.location) } : {},
      },

      // FROZEN: { aspects: [{ planetA, planetB, type, orb, applying }], calculatedAt }
      data: {
        default: null,
        parseHTML: (el) => {
          const raw = el.getAttribute("data-cached");
          return raw ? JSON.parse(raw) : null;
        },
        renderHTML: (attrs) =>
          attrs.data ? { "data-cached": JSON.stringify(attrs.data) } : {},
      },

      // displayConfig: { orb: number, aspectTypes: string[], showMinors: boolean }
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
    return [{ tag: "div[data-aspects-block]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-aspects-block": "", ...HTMLAttributes }];
  },

  addNodeView() {
    return ReactNodeViewRenderer(AspectsBlockView, {
      stopEvent: ({ event }) => {
        const target = event.target as HTMLElement;
        const tag = target?.tagName?.toLowerCase();
        if (tag === "button") return true;
        return false;
      },
    });
  },
});
