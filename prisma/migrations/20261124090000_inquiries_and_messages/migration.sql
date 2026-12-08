-- CreateTable Inquiry
CREATE TABLE IF NOT EXISTS "Inquiry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "buyerId" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "itemTitle" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "targetBudgetKobo" BIGINT,
    "targetDeadline" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "orderId" TEXT,
    "realm" TEXT NOT NULL DEFAULT 'demo',
    "createdAt" TEXT NOT NULL,
    "updatedAt" TEXT NOT NULL
);

-- CreateTable InquiryMessage
CREATE TABLE IF NOT EXISTS "InquiryMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "inquiryId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TEXT NOT NULL,
    CONSTRAINT "InquiryMessage_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Inquiry_buyerId_idx" ON "Inquiry"("buyerId");
CREATE INDEX IF NOT EXISTS "Inquiry_sellerId_idx" ON "Inquiry"("sellerId");
CREATE INDEX IF NOT EXISTS "Inquiry_businessId_idx" ON "Inquiry"("businessId");
CREATE INDEX IF NOT EXISTS "Inquiry_realm_idx" ON "Inquiry"("realm");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InquiryMessage_inquiryId_idx" ON "InquiryMessage"("inquiryId");
CREATE INDEX IF NOT EXISTS "InquiryMessage_senderId_idx" ON "InquiryMessage"("senderId");
