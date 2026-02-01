-- CreateEnum
CREATE TYPE "SessionType" AS ENUM ('PRACTICE', 'QUALIFYING', 'RACE');

-- CreateEnum
CREATE TYPE "TireCompound" AS ENUM ('SOFT', 'MEDIUM', 'HARD', 'INTERMEDIATE', 'WET');

-- CreateEnum
CREATE TYPE "TirePosition" AS ENUM ('FL', 'FR', 'RL', 'RR');

-- CreateEnum
CREATE TYPE "TireOrderStatus" AS ENUM ('PENDING', 'PREPARING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TireIssueType" AS ENUM ('WEAR', 'DAMAGE', 'PUNCTURE', 'PRESSURE');

-- CreateEnum
CREATE TYPE "TireIssueSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateTable
CREATE TABLE "vehicles" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "number" TEXT,
    "model" TEXT,
    "teamId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "teamId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "sessionType" "SessionType" NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3),
    "currentLap" INTEGER NOT NULL DEFAULT 0,
    "trackTemp" DOUBLE PRECISION,
    "airTemp" DOUBLE PRECISION,
    "vehicleId" TEXT NOT NULL,
    "eventId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tire_sets" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "compound" "TireCompound" NOT NULL,
    "totalLaps" INTEGER NOT NULL DEFAULT 0,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "teamId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tire_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tires" (
    "id" TEXT NOT NULL,
    "qrCode" TEXT NOT NULL,
    "serialNumber" TEXT,
    "position" "TirePosition" NOT NULL,
    "totalLaps" INTEGER NOT NULL DEFAULT 0,
    "currentPressure" DOUBLE PRECISION,
    "currentTemp" DOUBLE PRECISION,
    "tireSetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tires_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tire_orders" (
    "id" TEXT NOT NULL,
    "status" "TireOrderStatus" NOT NULL DEFAULT 'PENDING',
    "scheduledLap" INTEGER,
    "notes" TEXT,
    "scannedCount" INTEGER NOT NULL DEFAULT 0,
    "teamId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "tireSetId" TEXT NOT NULL,
    "sessionId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "tire_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tire_mounts" (
    "id" TEXT NOT NULL,
    "position" "TirePosition" NOT NULL,
    "pressure" DOUBLE PRECISION,
    "temperature" DOUBLE PRECISION,
    "orderId" TEXT NOT NULL,
    "tireId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "confirmedById" TEXT NOT NULL,
    "mountedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tire_mounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tire_unmounts" (
    "id" TEXT NOT NULL,
    "position" "TirePosition" NOT NULL,
    "finalPressure" DOUBLE PRECISION,
    "finalTemp" DOUBLE PRECISION,
    "wearLevel" INTEGER,
    "notes" TEXT,
    "tireId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "confirmedById" TEXT NOT NULL,
    "unmountedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tire_unmounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tire_issues" (
    "id" TEXT NOT NULL,
    "issueType" "TireIssueType" NOT NULL,
    "severity" "TireIssueSeverity" NOT NULL,
    "description" TEXT,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "tireId" TEXT NOT NULL,
    "reportedById" TEXT NOT NULL,
    "reportedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tire_issues_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tire_sets_teamId_name_key" ON "tire_sets"("teamId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "tires_qrCode_key" ON "tires"("qrCode");

-- AddForeignKey
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_sets" ADD CONSTRAINT "tire_sets_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tires" ADD CONSTRAINT "tires_tireSetId_fkey" FOREIGN KEY ("tireSetId") REFERENCES "tire_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_orders" ADD CONSTRAINT "tire_orders_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_orders" ADD CONSTRAINT "tire_orders_tireSetId_fkey" FOREIGN KEY ("tireSetId") REFERENCES "tire_sets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_orders" ADD CONSTRAINT "tire_orders_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_orders" ADD CONSTRAINT "tire_orders_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_mounts" ADD CONSTRAINT "tire_mounts_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "tire_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_mounts" ADD CONSTRAINT "tire_mounts_tireId_fkey" FOREIGN KEY ("tireId") REFERENCES "tires"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_mounts" ADD CONSTRAINT "tire_mounts_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_mounts" ADD CONSTRAINT "tire_mounts_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_unmounts" ADD CONSTRAINT "tire_unmounts_tireId_fkey" FOREIGN KEY ("tireId") REFERENCES "tires"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_unmounts" ADD CONSTRAINT "tire_unmounts_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_unmounts" ADD CONSTRAINT "tire_unmounts_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_issues" ADD CONSTRAINT "tire_issues_tireId_fkey" FOREIGN KEY ("tireId") REFERENCES "tires"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tire_issues" ADD CONSTRAINT "tire_issues_reportedById_fkey" FOREIGN KEY ("reportedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
