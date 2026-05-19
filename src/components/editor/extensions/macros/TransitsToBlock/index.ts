import { Node } from "@tiptap/core";
import { ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import type React from "react";
import { TransitsToBlockView } from "./TransitsToBlockView";

/**
 * /transits-to — hybrid live/static NodeView block.
 *
 * The only Phase 10 macro that uses a fetch-on-mount NodeView. `momentUTC` is
 * static (frozen at insertion); `cachedData` is live-side cache (re-fetchable
 * via the recalculate button). `chartDataAt` is the value of `Person.updatedAt`
 * at the time `cachedData` was last fetched — used to detect stale state.
 *
 * NOTE: The schema does NOT have `Person.chartUpdatedAt`. We reuse `Person.updatedAt`
 * (which advances on any Person mutation, including chart recalc). False positives
 * (e.g., notes edit triggering "stale") are acceptable for v1.2.
 * See .planning/phases/10-editor-macros/10-RESEARCH.md §"Pitfall 2".
 */
export const TransitsToBlock = Node.create({
  name: "transitsToBlock",
  group: "block",
  atom: true,
  draggable: true,

  addStorage() {
    // Default storage; Editor.tsx overrides via .extend({ addStorage() }) to inject mode + personId.
    // Mirrors macroSurface storage shape so the NodeView can read either editor.storage.macroSurface
    // or extension.storage transparently — and matches the test mock at
    // src/__tests__/components/transits-to-mismatch.test.tsx (extension.storage.editorSurface).
    return {
      editorSurface: "report" as "report" | "writing",
      reportSubjectPersonId: null as string | null,
    };
  },

  addAttributes() {
    return {
      personId: { default: null },
      personName: { default: "" },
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

      orb: { default: 1.0 },
      includeMinors: { default: false },

      // FROZEN aspects table for the configured moment
      cachedData: {
        default: null,
        parseHTML: (el) => {
          const raw = el.getAttribute("data-cached");
          return raw ? JSON.parse(raw) : null;
        },
        renderHTML: (attrs) =>
          attrs.cachedData ? { "data-cached": JSON.stringify(attrs.cachedData) } : {},
      },

      // ISO timestamp — when cachedData was fetched
      cachedAt: { default: null },

      // ISO timestamp — Person.updatedAt at fetch time. Stale if Person.updatedAt > chartDataAt.
      chartDataAt: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-transits-to-block]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", { "data-transits-to-block": "", ...HTMLAttributes }];
  },

  addNodeView() {
    // ReactNodeViewProps<HTMLElement> = NodeViewProps & { ref: RefObject<HTMLElement | null> }.
    // TransitsToBlockView is typed against the simpler NodeViewProps; the ref field is
    // unused but the cast is still required by ReactNodeViewRenderer's signature
    // (was previously cast as ComponentType<unknown>; tightened to the canonical type
    // here for tsc cleanliness — see deferred-items.md note from plan 10-08).
    return ReactNodeViewRenderer(
      TransitsToBlockView as unknown as React.ComponentType<ReactNodeViewProps<HTMLElement>>,
      {
        stopEvent: ({ event }) => {
          const target = event.target as HTMLElement;
          const tag = target?.tagName?.toLowerCase();
          // Allow recalculate, mismatch-banner action buttons
          if (tag === "button") return true;
          return false;
        },
      }
    );
  },
});
