-- Add Ghost publishing bridge metadata for one-way Writing sync.
ALTER TABLE "Writing"
  ADD COLUMN "ghostPostId" TEXT,
  ADD COLUMN "ghostPostUrl" TEXT,
  ADD COLUMN "ghostPostSlug" TEXT,
  ADD COLUMN "ghostUpdatedAt" TEXT,
  ADD COLUMN "ghostLastSyncHash" TEXT,
  ADD COLUMN "ghostLastSyncedAt" TIMESTAMP(3);

CREATE INDEX "Writing_ghostPostId_idx" ON "Writing"("ghostPostId");
