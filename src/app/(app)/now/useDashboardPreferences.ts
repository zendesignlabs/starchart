/**
 * Re-export shim for the DASH-09 hook.
 *
 * The implementation lives at `src/hooks/useDashboardPreferences.ts` per the
 * Phase 11-15 plan's `files_modified` list. The Wave 0 test contract
 * (`src/__tests__/components/dashboard-preferences.test.tsx`) imports from
 * `@/app/(app)/now/useDashboardPreferences`, so this module forwards the
 * same surface. Both import paths resolve to the same hook instance.
 */

export {
  useDashboardPreferences,
  type CardId,
  type DashboardPreferences,
} from "@/hooks/useDashboardPreferences";
