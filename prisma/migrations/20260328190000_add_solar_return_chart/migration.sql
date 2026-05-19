-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "solarReturnChartId" TEXT;

-- CreateTable
CREATE TABLE "SolarReturnChart" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "returnYear" INTEGER NOT NULL,
    "returnDatetime" TIMESTAMP(3) NOT NULL,
    "locationLabel" TEXT NOT NULL,
    "locationLat" DOUBLE PRECISION NOT NULL,
    "locationLng" DOUBLE PRECISION NOT NULL,
    "locationMode" TEXT NOT NULL,
    "chartData" JSONB NOT NULL,
    "coverageWindowEnd" TIMESTAMP(3) NOT NULL,
    "generatorVersion" TEXT NOT NULL DEFAULT 'v1',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SolarReturnChart_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SolarReturnChart_userId_idx" ON "SolarReturnChart"("userId");

-- CreateIndex
CREATE INDEX "SolarReturnChart_personId_idx" ON "SolarReturnChart"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "SolarReturnChart_personId_returnYear_key" ON "SolarReturnChart"("personId", "returnYear");

-- AddForeignKey
ALTER TABLE "SolarReturnChart" ADD CONSTRAINT "SolarReturnChart_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_solarReturnChartId_fkey" FOREIGN KEY ("solarReturnChartId") REFERENCES "SolarReturnChart"("id") ON DELETE SET NULL ON UPDATE CASCADE;
