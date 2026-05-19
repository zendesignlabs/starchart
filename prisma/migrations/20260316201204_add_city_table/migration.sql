-- AlterTable
ALTER TABLE "Person" ALTER COLUMN "birthTimezone" SET DEFAULT 'UTC';

-- CreateTable
CREATE TABLE "City" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "adminRegion" TEXT,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "population" INTEGER NOT NULL,
    "scaleRank" INTEGER NOT NULL DEFAULT 0,
    "isCapital" BOOLEAN NOT NULL DEFAULT false,
    "isSpiritualSite" BOOLEAN NOT NULL DEFAULT false,
    "spiritualTier" INTEGER,
    "spiritualNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "City_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "City_countryCode_idx" ON "City"("countryCode");

-- CreateIndex
CREATE INDEX "City_isSpiritualSite_idx" ON "City"("isSpiritualSite");
