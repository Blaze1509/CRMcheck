-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "DemoRequest" (
    "id" SERIAL NOT NULL,
    "contactName" VARCHAR(100) NOT NULL,
    "businessName" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(15) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "city" VARCHAR(100),
    "teamSize" VARCHAR(40) NOT NULL,
    "plan" VARCHAR(60) NOT NULL,
    "preferredDate" VARCHAR(10) NOT NULL,
    "preferredSlot" VARCHAR(40) NOT NULL,
    "note" VARCHAR(1000),
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "decidedBy" VARCHAR(255),
    "decidedAt" TIMESTAMPTZ(6),
    "rejectReason" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DemoRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FounderNotification" (
    "id" SERIAL NOT NULL,
    "requestId" INTEGER NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" VARCHAR(500),
    "sentAt" TIMESTAMPTZ(6),

    CONSTRAINT "FounderNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Organization" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(40) NOT NULL,
    "status" VARCHAR(30) NOT NULL DEFAULT 'AWAITING_DATABASE',
    "requestId" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DemoRequest_email_status_idx" ON "DemoRequest"("email", "status");

-- CreateIndex
CREATE INDEX "DemoRequest_createdAt_idx" ON "DemoRequest"("createdAt");

-- CreateIndex
CREATE INDEX "FounderNotification_status_nextAttemptAt_idx" ON "FounderNotification"("status", "nextAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "FounderNotification_requestId_email_key" ON "FounderNotification"("requestId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_requestId_key" ON "Organization"("requestId");

-- AddForeignKey
ALTER TABLE "FounderNotification" ADD CONSTRAINT "FounderNotification_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "DemoRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "DemoRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

