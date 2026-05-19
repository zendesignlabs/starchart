// scripts/backfill-owner.ts
// Assigns all existing tenant rows to OWNER_USER_ID.
// Run BEFORE applying the NOT NULL constraint on userId columns.
//
// Usage:
//   OWNER_USER_ID=<user-id> npx tsx scripts/backfill-owner.ts
//
// Prerequisites: The userId columns must already exist as nullable (String?) in the DB.
// This happens after you run `prisma migrate` or `prisma db push` with the schema change
// that adds userId as nullable. After this script succeeds, update schema to NOT NULL
// and run migrate/push again.

import { PrismaClient } from '../src/generated/prisma';

const prisma = new PrismaClient();
const OWNER_USER_ID = process.env.OWNER_USER_ID;

if (!OWNER_USER_ID) {
  console.error('ERROR: OWNER_USER_ID environment variable is required.');
  console.error('This is the Neon Auth user ID of the existing owner account.');
  console.error('Usage: OWNER_USER_ID=<user-id> npx tsx scripts/backfill-owner.ts');
  process.exit(1);
}

const TENANT_TABLES = ['Person', 'Report', 'Macro', 'Writing'] as const;

async function main() {
  console.log(`Backfilling all data to owner: ${OWNER_USER_ID}`);
  console.log('---');

  // Step 1: Backfill userId on tenant tables
  for (const table of TENANT_TABLES) {
    const result = await prisma.$executeRawUnsafe(
      `UPDATE "${table}" SET "userId" = $1 WHERE "userId" IS NULL`,
      OWNER_USER_ID
    );
    console.log(`${table}: ${result} rows backfilled`);
  }

  // Step 2: Handle PractitionerProfile singleton
  const singleton = await prisma.$queryRawUnsafe(
    `SELECT * FROM "PractitionerProfile" WHERE "id" = 'singleton' LIMIT 1`
  ) as any[];

  if (singleton.length > 0) {
    // Update singleton row: set userId only (id stays as 'singleton' until migration renames it)
    await prisma.$executeRawUnsafe(
      `UPDATE "PractitionerProfile" SET "userId" = $1 WHERE "id" = 'singleton'`,
      OWNER_USER_ID
    );
    console.log(`PractitionerProfile: singleton row assigned to owner`);
  } else {
    // No singleton exists; backfill any NULL userId rows
    const result = await prisma.$executeRawUnsafe(
      `UPDATE "PractitionerProfile" SET "userId" = $1 WHERE "userId" IS NULL`,
      OWNER_USER_ID
    );
    console.log(`PractitionerProfile: ${result} rows backfilled`);
  }

  // Step 3: Verify no NULL userId rows remain
  console.log('\n--- Verification ---');
  let hasNulls = false;
  for (const table of [...TENANT_TABLES, 'PractitionerProfile' as const]) {
    const result = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*) as count FROM "${table}" WHERE "userId" IS NULL`
    ) as any[];
    const nullCount = Number(result[0].count);
    const status = nullCount === 0 ? 'OK' : 'FAIL';
    console.log(`${table}: ${nullCount} NULL rows [${status}]`);
    if (nullCount > 0) hasNulls = true;
  }

  if (hasNulls) {
    console.error('\nERROR: NULL userId rows remain. Backfill incomplete.');
    process.exit(1);
  }

  console.log('\nBackfill complete. All rows assigned to owner.');
  console.log('Next: Run prisma migrate (or db push) to set userId columns to NOT NULL.');
}

main()
  .catch((e) => {
    console.error('Backfill failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
