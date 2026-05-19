// scripts/migrate-r2-keys.ts
// Copies existing R2 objects from unprefixed keys to owner-prefixed keys.
// Also updates database URL references in Macro.images JSON field.
//
// Run AFTER backfill-owner.ts has completed successfully.
//
// Usage:
//   OWNER_USER_ID=<id> R2_ACCOUNT_ID=<id> R2_ACCESS_KEY_ID=<key> R2_SECRET_ACCESS_KEY=<secret> \
//   R2_BUCKET_NAME=<bucket> R2_PUBLIC_URL=<url> npx tsx scripts/migrate-r2-keys.ts [--delete-originals]
//
// Default behavior: copies objects to new prefixed keys, preserves originals.
// Pass --delete-originals to remove original objects after copying.
//
// IMPORTANT: This script instantiates its own S3Client directly. It does NOT import
// from src/lib/r2.ts — migration scripts should be self-contained.

import {
  S3Client,
  ListObjectsV2Command,
  CopyObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { PrismaClient } from '../src/generated/prisma';

const prisma = new PrismaClient();
const OWNER_USER_ID = process.env.OWNER_USER_ID;
const R2_BUCKET = process.env.R2_BUCKET_NAME;
const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL;
const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const DELETE_ORIGINALS = process.argv.includes('--delete-originals');

if (!OWNER_USER_ID || !R2_BUCKET || !R2_PUBLIC_URL || !R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
  console.error('ERROR: The following environment variables are required:');
  console.error('  OWNER_USER_ID, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,');
  console.error('  R2_BUCKET_NAME, R2_PUBLIC_URL');
  console.error('');
  console.error('Usage: OWNER_USER_ID=<id> ... npx tsx scripts/migrate-r2-keys.ts [--delete-originals]');
  process.exit(1);
}

const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  },
});

// Known R2 key prefixes used by the app (without userId prefix)
const KNOWN_PREFIXES = ['macros/', 'maps/', 'images/'];

async function main() {
  console.log(`Migrating R2 objects to owner prefix: ${OWNER_USER_ID}/`);
  console.log(`Bucket: ${R2_BUCKET}`);
  console.log(`Delete originals: ${DELETE_ORIGINALS}`);
  console.log('---');

  let migrated = 0;
  let skipped = 0;
  let continuationToken: string | undefined;

  do {
    const listResult = await r2.send(
      new ListObjectsV2Command({
        Bucket: R2_BUCKET,
        ContinuationToken: continuationToken,
      })
    );

    for (const obj of listResult.Contents || []) {
      const key = obj.Key!;

      // Skip objects that are NOT starting with a known prefix — they are already
      // prefixed with a userId or some other namespace.
      const hasKnownPrefix = KNOWN_PREFIXES.some((p) => key.startsWith(p));
      if (!hasKnownPrefix) {
        console.log(`  Skipped (already prefixed): ${key}`);
        skipped++;
        continue;
      }

      const newKey = `${OWNER_USER_ID}/${key}`;

      // Copy to new key
      await r2.send(
        new CopyObjectCommand({
          Bucket: R2_BUCKET,
          CopySource: `${R2_BUCKET}/${key}`,
          Key: newKey,
        })
      );

      console.log(`  Copied: ${key} -> ${newKey}`);

      if (DELETE_ORIGINALS) {
        await r2.send(
          new DeleteObjectCommand({
            Bucket: R2_BUCKET,
            Key: key,
          })
        );
        console.log(`  Deleted original: ${key}`);
      }

      migrated++;
    }

    continuationToken = listResult.NextContinuationToken;
  } while (continuationToken);

  console.log(`\n--- R2 Migration Summary ---`);
  console.log(`Migrated: ${migrated} objects`);
  console.log(`Skipped (already prefixed): ${skipped} objects`);

  // Update database references to R2 URLs
  if (migrated > 0) {
    console.log('\nUpdating database URL references...');

    // Update Macro images JSON field — contains R2 URLs for macro images
    const macroCount = await prisma.$executeRawUnsafe(
      `UPDATE "Macro" SET "images" = REPLACE("images"::text, $1, $2)::jsonb WHERE "images"::text LIKE $3`,
      `${R2_PUBLIC_URL}/macros/`,
      `${R2_PUBLIC_URL}/${OWNER_USER_ID}/macros/`,
      `%${R2_PUBLIC_URL}/macros/%`
    );
    console.log(`  Macro image URLs updated: ${macroCount} rows`);
  }

  console.log('\nR2 key migration complete.');
  if (!DELETE_ORIGINALS) {
    console.log('Original objects preserved. Re-run with --delete-originals to remove them after verification.');
  }
}

main()
  .catch((e) => {
    console.error('R2 migration failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
