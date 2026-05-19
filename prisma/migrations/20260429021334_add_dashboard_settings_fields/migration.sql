-- AlterTable
ALTER TABLE "PractitionerProfile"
  ADD COLUMN "defaultOrb" DECIMAL(3,2),
  ADD COLUMN "animationTickSpeed" TEXT,
  ADD COLUMN "defaultMinorAspects" BOOLEAN,
  ADD COLUMN "dashboardPreferences" JSONB;

-- Backfill existing rows so Phase 11's try/catch fallback in (app)/now/page.tsx
-- can be retired in a follow-up. NULLs would force every consumer to coalesce
-- with `?? DEFAULT_VALUE`; populating once at migration time eliminates that
-- complexity. See 09-RESEARCH.md §"Pitfall 4: NULL-vs-Default Read Semantics".
UPDATE "PractitionerProfile"
  SET "defaultOrb" = 1.00,
      "animationTickSpeed" = '1d',
      "defaultMinorAspects" = false,
      "dashboardPreferences" = '{}'::jsonb
  WHERE "defaultOrb" IS NULL;
