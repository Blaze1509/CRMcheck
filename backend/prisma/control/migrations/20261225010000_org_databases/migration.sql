-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "activatedAt" TIMESTAMPTZ(6),
ADD COLUMN     "databaseUrl" TEXT,
ADD COLUMN     "inviteError" VARCHAR(500),
ADD COLUMN     "invitedAt" TIMESTAMPTZ(6),
ADD COLUMN     "lastError" VARCHAR(500),
ADD COLUMN     "lockedUntil" TIMESTAMPTZ(6),
ADD COLUMN     "neonProjectId" VARCHAR(64),
ADD COLUMN     "projectName" VARCHAR(64),
ADD COLUMN     "readyAt" TIMESTAMPTZ(6),
ALTER COLUMN "status" SET DEFAULT 'CREATING';

-- CreateIndex
CREATE UNIQUE INDEX "Organization_projectName_key" ON "Organization"("projectName");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_neonProjectId_key" ON "Organization"("neonProjectId");

-- CreateIndex
CREATE INDEX "Organization_status_idx" ON "Organization"("status");

