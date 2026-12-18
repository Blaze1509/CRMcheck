-- Baseline (2026-12-13, A20): the complete schema.prisma as of this migration, generated with
-- `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script` (Prisma 6.19.3).
-- Empty databases: `prisma migrate deploy` applies this. Existing databases whose schema already matches:
-- verify with `prisma migrate diff --from-url <db> --to-schema-datamodel prisma/schema.prisma` (read-only), then
-- `prisma migrate resolve --applied 20261213000000_baseline` (records it, executes nothing).
-- The pre-baseline history is preserved unchanged in prisma/migrations-archive/pre-baseline/.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "role" TEXT NOT NULL,
    "secretPassword" TEXT NOT NULL DEFAULT 'DEFAULTSECRET',
    "brandName" VARCHAR(100),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Call" (
    "id" SERIAL NOT NULL,
    "problem" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "assignedTo" TEXT,
    "assignedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedBy" TEXT,
    "completedAt" TIMESTAMP(3),
    "customerId" INTEGER,
    "address" TEXT,
    "customerName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT NOT NULL,
    "remark" TEXT,
    "engineerRemark" TEXT,
    "assignedBy" TEXT,
    "callCount" INTEGER NOT NULL DEFAULT 1,
    "lastCalledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "visitedAt" TIMESTAMP(3),
    "visitedBy" TEXT,
    "visitedRemark" TEXT,
    "dcCompletedAt" TIMESTAMP(3),
    "dcCompletedBy" TEXT,
    "dcRemark" TEXT,
    "dcRequired" BOOLEAN NOT NULL DEFAULT false,
    "dcStatus" TEXT,

    CONSTRAINT "Call_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "outsideCalls" INTEGER NOT NULL DEFAULT 0,
    "carryInServices" INTEGER NOT NULL DEFAULT 0,
    "totalInteractions" INTEGER NOT NULL DEFAULT 0,
    "lastCallDate" TIMESTAMP(3),
    "lastServiceDate" TIMESTAMP(3),
    "lastActivityDate" TIMESTAMP(3),

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" SERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "callId" INTEGER,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "City" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "City_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Area" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "cityId" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "Area_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceCategory" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CarryInService" (
    "id" SERIAL NOT NULL,
    "customerName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "category" TEXT NOT NULL,
    "serviceDescription" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "customerId" INTEGER,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedBy" TEXT,
    "completedAt" TIMESTAMP(3),
    "completeRemark" TEXT,
    "deliveredBy" TEXT,
    "deliveredAt" TIMESTAMP(3),
    "deliverRemark" TEXT,
    "checkRemark" TEXT,
    "checkedBy" TEXT,
    "checkedAt" TIMESTAMP(6),
    "repairingAt" TIMESTAMP(6),
    "repairingBy" TEXT,
    "repairingRemark" TEXT,
    "warrantyAt" TIMESTAMP(6),
    "warrantyBy" TEXT,
    "warrantyRemark" TEXT,

    CONSTRAINT "CarryInService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtpToken" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "otp" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OtpToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeletionHistory" (
    "id" SERIAL NOT NULL,
    "deletedBy" INTEGER NOT NULL,
    "deletedByName" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "callCount" INTEGER NOT NULL,

    CONSTRAINT "DeletionHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceDeletionHistory" (
    "id" SERIAL NOT NULL,
    "deletedBy" INTEGER NOT NULL,
    "deletedByName" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serviceCount" INTEGER NOT NULL,

    CONSTRAINT "ServiceDeletionHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesEntry" (
    "id" SERIAL NOT NULL,
    "firmName" VARCHAR(255) NOT NULL,
    "gstNo" VARCHAR(15) NOT NULL,
    "contactPerson1Name" VARCHAR(100) NOT NULL,
    "contactPerson1Number" VARCHAR(15) NOT NULL,
    "contactPerson2Name" VARCHAR(100),
    "contactPerson2Number" VARCHAR(15),
    "accountContactName" VARCHAR(100),
    "accountContactNumber" VARCHAR(15),
    "address" VARCHAR(500) NOT NULL,
    "landmark" VARCHAR(200),
    "pincode" VARCHAR(6) NOT NULL,
    "email" VARCHAR(255),
    "createdBy" VARCHAR(50) NOT NULL,
    "createdById" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "delayCount" INTEGER NOT NULL DEFAULT 0,
    "delayedBy" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "lastActivityDate" TIMESTAMPTZ(6),
    "reminderDate" TIMESTAMPTZ(6),
    "area" VARCHAR(100),
    "city" VARCHAR(100) NOT NULL,
    "whatsappNumber" VARCHAR(15),

    CONSTRAINT "SalesEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesLog" (
    "id" SERIAL NOT NULL,
    "salesEntryId" INTEGER NOT NULL,
    "logType" VARCHAR(10) NOT NULL,
    "callType" VARCHAR(10),
    "remark" TEXT,
    "loggedBy" VARCHAR(50) NOT NULL,
    "loggedById" INTEGER,
    "loggedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "latitude" DOUBLE PRECISION,
    "locationAccuracy" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,

    CONSTRAINT "SalesLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PublicAccessToken" (
    "id" SERIAL NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(6) NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PublicAccessToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" SERIAL NOT NULL,
    "salesEntryId" INTEGER NOT NULL,
    "orderRemark" TEXT NOT NULL,
    "calledBy" VARCHAR(50),
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdBy" VARCHAR(50) NOT NULL,
    "createdById" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "billingRemark" TEXT,
    "billedBy" VARCHAR(50),
    "billedAt" TIMESTAMPTZ(6),
    "completionRemark" TEXT,
    "completedBy" VARCHAR(50),
    "completedAt" TIMESTAMPTZ(6),
    "cancelledBy" VARCHAR(50),
    "cancelledAt" TIMESTAMPTZ(6),
    "revertRemark" TEXT,
    "dispatchFrom" VARCHAR(50),
    "brandName" VARCHAR(100) NOT NULL DEFAULT '',

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Brand" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrandProduct" (
    "id" SERIAL NOT NULL,
    "brandName" VARCHAR(100) NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "configuration" VARCHAR(500) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrandProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Location" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderHold" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "remark" TEXT NOT NULL,
    "heldBy" VARCHAR(50) NOT NULL,
    "heldById" INTEGER,
    "heldAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderHold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthAttempt" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,
    "firstFailedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastFailedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE INDEX "Call_assignedTo_idx" ON "Call"("assignedTo");

-- CreateIndex
CREATE INDEX "Call_createdBy_idx" ON "Call"("createdBy");

-- CreateIndex
CREATE INDEX "Call_phone_category_status_idx" ON "Call"("phone", "category", "status");

-- CreateIndex
CREATE INDEX "Call_dcRequired_dcStatus_idx" ON "Call"("dcRequired", "dcStatus");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_phone_key" ON "Customer"("phone");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_idx" ON "Notification"("userId", "isRead");

-- CreateIndex
CREATE UNIQUE INDEX "City_name_key" ON "City"("name");

-- CreateIndex
CREATE INDEX "City_name_idx" ON "City"("name");

-- CreateIndex
CREATE INDEX "Area_cityId_idx" ON "Area"("cityId");

-- CreateIndex
CREATE INDEX "Area_name_idx" ON "Area"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Area_name_cityId_key" ON "Area"("name", "cityId");

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceCategory_name_key" ON "ServiceCategory"("name");

-- CreateIndex
CREATE INDEX "CarryInService_phone_idx" ON "CarryInService"("phone");

-- CreateIndex
CREATE INDEX "CarryInService_status_idx" ON "CarryInService"("status");

-- CreateIndex
CREATE INDEX "CarryInService_createdBy_idx" ON "CarryInService"("createdBy");

-- CreateIndex
CREATE UNIQUE INDEX "OtpToken_token_key" ON "OtpToken"("token");

-- CreateIndex
CREATE INDEX "OtpToken_email_token_idx" ON "OtpToken"("email", "token");

-- CreateIndex
CREATE INDEX "OtpToken_expiresAt_idx" ON "OtpToken"("expiresAt");

-- CreateIndex
CREATE INDEX "DeletionHistory_deletedBy_idx" ON "DeletionHistory"("deletedBy");

-- CreateIndex
CREATE INDEX "DeletionHistory_deletedAt_idx" ON "DeletionHistory"("deletedAt");

-- CreateIndex
CREATE INDEX "ServiceDeletionHistory_deletedBy_idx" ON "ServiceDeletionHistory"("deletedBy");

-- CreateIndex
CREATE INDEX "ServiceDeletionHistory_deletedAt_idx" ON "ServiceDeletionHistory"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SalesEntry_gstNo_key" ON "SalesEntry"("gstNo");

-- CreateIndex
CREATE INDEX "SalesEntry_firmName_idx" ON "SalesEntry"("firmName");

-- CreateIndex
CREATE INDEX "SalesEntry_city_idx" ON "SalesEntry"("city");

-- CreateIndex
CREATE INDEX "SalesEntry_gstNo_idx" ON "SalesEntry"("gstNo");

-- CreateIndex
CREATE INDEX "SalesEntry_createdBy_idx" ON "SalesEntry"("createdBy");

-- CreateIndex
CREATE INDEX "SalesEntry_createdAt_idx" ON "SalesEntry"("createdAt");

-- CreateIndex
CREATE INDEX "SalesEntry_contactPerson1Number_idx" ON "SalesEntry"("contactPerson1Number");

-- CreateIndex
CREATE INDEX "SalesEntry_reminderDate_idx" ON "SalesEntry"("reminderDate");

-- CreateIndex
CREATE INDEX "SalesLog_salesEntryId_loggedAt_idx" ON "SalesLog"("salesEntryId", "loggedAt" DESC);

-- CreateIndex
CREATE INDEX "SalesLog_logType_idx" ON "SalesLog"("logType");

-- CreateIndex
CREATE INDEX "SalesLog_loggedBy_idx" ON "SalesLog"("loggedBy");

-- CreateIndex
CREATE INDEX "SalesLog_loggedAt_idx" ON "SalesLog"("loggedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "PublicAccessToken_token_key" ON "PublicAccessToken"("token");

-- CreateIndex
CREATE INDEX "PublicAccessToken_token_idx" ON "PublicAccessToken"("token");

-- CreateIndex
CREATE INDEX "PublicAccessToken_expiresAt_idx" ON "PublicAccessToken"("expiresAt");

-- CreateIndex
CREATE INDEX "Order_salesEntryId_idx" ON "Order"("salesEntryId");

-- CreateIndex
CREATE INDEX "Order_status_idx" ON "Order"("status");

-- CreateIndex
CREATE INDEX "Order_createdById_idx" ON "Order"("createdById");

-- CreateIndex
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");

-- CreateIndex
CREATE INDEX "Order_brandName_idx" ON "Order"("brandName");

-- CreateIndex
CREATE UNIQUE INDEX "Brand_name_key" ON "Brand"("name");

-- CreateIndex
CREATE INDEX "Brand_name_idx" ON "Brand"("name");

-- CreateIndex
CREATE INDEX "BrandProduct_brandName_idx" ON "BrandProduct"("brandName");

-- CreateIndex
CREATE INDEX "BrandProduct_code_idx" ON "BrandProduct"("code");

-- CreateIndex
CREATE UNIQUE INDEX "BrandProduct_brandName_code_key" ON "BrandProduct"("brandName", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Location_name_key" ON "Location"("name");

-- CreateIndex
CREATE INDEX "Location_name_idx" ON "Location"("name");

-- CreateIndex
CREATE INDEX "OrderHold_orderId_idx" ON "OrderHold"("orderId");

-- CreateIndex
CREATE INDEX "OrderHold_heldAt_idx" ON "OrderHold"("heldAt");

-- CreateIndex
CREATE UNIQUE INDEX "AuthAttempt_key_key" ON "AuthAttempt"("key");

-- CreateIndex
CREATE INDEX "AuthAttempt_lockedUntil_idx" ON "AuthAttempt"("lockedUntil");

-- AddForeignKey
ALTER TABLE "Call" ADD CONSTRAINT "Call_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Area" ADD CONSTRAINT "Area_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CarryInService" ADD CONSTRAINT "CarryInService_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeletionHistory" ADD CONSTRAINT "DeletionHistory_deletedBy_fkey" FOREIGN KEY ("deletedBy") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceDeletionHistory" ADD CONSTRAINT "ServiceDeletionHistory_deletedBy_fkey" FOREIGN KEY ("deletedBy") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesEntry" ADD CONSTRAINT "SalesEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesLog" ADD CONSTRAINT "SalesLog_salesEntry_fkey" FOREIGN KEY ("salesEntryId") REFERENCES "SalesEntry"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "SalesLog" ADD CONSTRAINT "SalesLog_user_fkey" FOREIGN KEY ("loggedById") REFERENCES "User"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_salesEntryId_fkey" FOREIGN KEY ("salesEntryId") REFERENCES "SalesEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderHold" ADD CONSTRAINT "OrderHold_heldById_fkey" FOREIGN KEY ("heldById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderHold" ADD CONSTRAINT "OrderHold_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

