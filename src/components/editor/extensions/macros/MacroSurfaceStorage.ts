import { Extension } from "@tiptap/core";

/**
 * Surface-context detection for Phase 10 macros.
 *
 * Mirrors the existing `WritingModeStorage` pattern at Editor.tsx:251-256.
 * Macro slash-command handlers and the `TransitsToBlock` NodeView read this
 * storage to decide:
 *   - /transits-to in 'report' surface: skip ChartContextPickerModal (use implicit reportSubjectPersonId)
 *   - /transits-to in 'writing' surface: open ChartContextPickerModal first
 *   - person-mismatch banner only renders in 'report' surface
 *
 * Critical: editorSurface MUST be definitively "report" or "writing" — never undefined.
 * The default branch handles mode === "macro" by falling back to "report" so the
 * mismatch-banner check is well-defined (Pitfall 4 in RESEARCH).
 */
export interface MacroSurfaceStorage {
  editorSurface: "report" | "writing";
  reportSubjectPersonId: string | null;
}

export interface MacroSurfaceStorageOptions {
  mode: "report" | "macro" | "writing" | undefined;
  personId: string | null | undefined;
}

export function createMacroSurfaceStorage(options: MacroSurfaceStorageOptions) {
  const { mode, personId } = options;
  return Extension.create({
    name: "macroSurface",
    addStorage(): MacroSurfaceStorage {
      return {
        // Defensive — anything that's not "writing" defaults to "report"
        editorSurface: mode === "writing" ? "writing" : "report",
        // In writing mode, person is selected per-command via ChartContextPickerModal — no implicit subject
        reportSubjectPersonId: mode === "writing" ? null : (personId ?? null),
      };
    },
  });
}
