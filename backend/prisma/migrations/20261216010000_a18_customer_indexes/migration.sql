-- CreateIndex
CREATE INDEX "Call_customerId_idx" ON "Call"("customerId");

-- CreateIndex
CREATE INDEX "Customer_lastActivityDate_id_idx" ON "Customer"("lastActivityDate" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "CarryInService_customerId_idx" ON "CarryInService"("customerId");

