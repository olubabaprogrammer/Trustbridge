PRAGMA foreign_keys=OFF;

-- Realm is a storage concern. Existing rows are demo data.
-- The database default is demo, the least-privileged realm; the app always
-- writes realm explicitly on new rows.
ALTER TABLE "User" ADD COLUMN "realm" TEXT NOT NULL DEFAULT 'demo';
ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT;
ALTER TABLE "Business" ADD COLUMN "realm" TEXT NOT NULL DEFAULT 'demo';
ALTER TABLE "Order" ADD COLUMN "realm" TEXT NOT NULL DEFAULT 'demo';
ALTER TABLE "Dispute" ADD COLUMN "realm" TEXT NOT NULL DEFAULT 'demo';
ALTER TABLE "Payment" ADD COLUMN "realm" TEXT NOT NULL DEFAULT 'demo';

-- Email is unique inside a realm, not globally.
DROP INDEX "User_email_key";
CREATE UNIQUE INDEX "User_realm_email_key" ON "User"("realm", "email");
CREATE INDEX "User_realm_idx" ON "User"("realm");
CREATE INDEX "Business_realm_idx" ON "Business"("realm");
CREATE INDEX "Order_realm_idx" ON "Order"("realm");
CREATE INDEX "Dispute_realm_idx" ON "Dispute"("realm");
CREATE INDEX "Payment_realm_idx" ON "Payment"("realm");

-- One reviewer in each realm. The real reviewer is the admin.
CREATE UNIQUE INDEX "User_one_reviewer_per_realm"
ON "User"("realm")
WHERE "role" = 'reviewer';

CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "realm" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TEXT NOT NULL,
    "expiresAt" TEXT NOT NULL,
    CONSTRAINT "Session_realm_check" CHECK ("realm" IN ('demo', 'real')),
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- Realm values are closed and immutable.
CREATE TRIGGER "User_realm_valid_insert"
BEFORE INSERT ON "User"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'User realm must be demo or real');
END;

CREATE TRIGGER "User_realm_valid_update"
BEFORE UPDATE ON "User"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'User realm must be demo or real');
END;

CREATE TRIGGER "User_realm_immutable"
BEFORE UPDATE OF "realm" ON "User"
WHEN OLD."realm" <> NEW."realm"
BEGIN
  SELECT RAISE(ABORT, 'User realm is immutable');
END;

CREATE TRIGGER "Business_realm_valid_insert"
BEFORE INSERT ON "Business"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'Business realm must be demo or real');
END;

CREATE TRIGGER "Business_realm_valid_update"
BEFORE UPDATE ON "Business"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'Business realm must be demo or real');
END;

CREATE TRIGGER "Business_realm_immutable"
BEFORE UPDATE OF "realm" ON "Business"
WHEN OLD."realm" <> NEW."realm"
BEGIN
  SELECT RAISE(ABORT, 'Business realm is immutable');
END;

CREATE TRIGGER "Order_realm_valid_insert"
BEFORE INSERT ON "Order"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'Order realm must be demo or real');
END;

CREATE TRIGGER "Order_realm_valid_update"
BEFORE UPDATE ON "Order"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'Order realm must be demo or real');
END;

CREATE TRIGGER "Order_realm_immutable"
BEFORE UPDATE OF "realm" ON "Order"
WHEN OLD."realm" <> NEW."realm"
BEGIN
  SELECT RAISE(ABORT, 'Order realm is immutable');
END;

CREATE TRIGGER "Dispute_realm_valid_insert"
BEFORE INSERT ON "Dispute"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'Dispute realm must be demo or real');
END;

CREATE TRIGGER "Dispute_realm_valid_update"
BEFORE UPDATE ON "Dispute"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'Dispute realm must be demo or real');
END;

CREATE TRIGGER "Dispute_realm_immutable"
BEFORE UPDATE OF "realm" ON "Dispute"
WHEN OLD."realm" <> NEW."realm"
BEGIN
  SELECT RAISE(ABORT, 'Dispute realm is immutable');
END;

CREATE TRIGGER "Payment_realm_valid_insert"
BEFORE INSERT ON "Payment"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'Payment realm must be demo or real');
END;

CREATE TRIGGER "Payment_realm_valid_update"
BEFORE UPDATE ON "Payment"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'Payment realm must be demo or real');
END;

CREATE TRIGGER "Payment_realm_immutable"
BEFORE UPDATE OF "realm" ON "Payment"
WHEN OLD."realm" <> NEW."realm"
BEGIN
  SELECT RAISE(ABORT, 'Payment realm is immutable');
END;

CREATE TRIGGER "Session_realm_valid_insert"
BEFORE INSERT ON "Session"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'Session realm must be demo or real');
END;

CREATE TRIGGER "Session_realm_valid_update"
BEFORE UPDATE ON "Session"
WHEN NEW."realm" NOT IN ('demo', 'real')
BEGIN
  SELECT RAISE(ABORT, 'Session realm must be demo or real');
END;

CREATE TRIGGER "Session_realm_immutable"
BEFORE UPDATE OF "realm" ON "Session"
WHEN OLD."realm" <> NEW."realm"
BEGIN
  SELECT RAISE(ABORT, 'Session realm is immutable');
END;

-- Cross-realm links are rejected. A missing referenced row is allowed so
-- synthetic repository tests can still build detached fixtures.
CREATE TRIGGER "User_business_realm_guard_insert"
BEFORE INSERT ON "User"
WHEN NEW."businessId" IS NOT NULL AND EXISTS (
  SELECT 1 FROM "Business"
  WHERE "id" = NEW."businessId"
    AND ("realm" <> NEW."realm" OR "ownerId" <> NEW."id")
)
BEGIN
  SELECT RAISE(ABORT, 'User business must belong to the same realm and user');
END;

CREATE TRIGGER "User_business_realm_guard_update"
BEFORE UPDATE ON "User"
WHEN NEW."businessId" IS NOT NULL AND EXISTS (
  SELECT 1 FROM "Business"
  WHERE "id" = NEW."businessId"
    AND ("realm" <> NEW."realm" OR "ownerId" <> NEW."id")
)
BEGIN
  SELECT RAISE(ABORT, 'User business must belong to the same realm and user');
END;

CREATE TRIGGER "Business_owner_realm_guard_insert"
BEFORE INSERT ON "Business"
WHEN EXISTS (
  SELECT 1 FROM "User"
  WHERE "id" = NEW."ownerId" AND "realm" <> NEW."realm"
)
BEGIN
  SELECT RAISE(ABORT, 'Business owner must belong to the same realm');
END;

CREATE TRIGGER "Business_owner_realm_guard_update"
BEFORE UPDATE ON "Business"
WHEN EXISTS (
  SELECT 1 FROM "User"
  WHERE "id" = NEW."ownerId" AND "realm" <> NEW."realm"
)
BEGIN
  SELECT RAISE(ABORT, 'Business owner must belong to the same realm');
END;

CREATE TRIGGER "Order_party_realm_guard_insert"
BEFORE INSERT ON "Order"
BEGIN
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM "User"
      WHERE "id" = NEW."buyerId" AND "realm" <> NEW."realm"
    )
    THEN RAISE(ABORT, 'Order buyer must belong to the same realm')
  END;

  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM "User"
      WHERE "id" = NEW."sellerId" AND "realm" <> NEW."realm"
    )
    THEN RAISE(ABORT, 'Order seller must belong to the same realm')
  END;

  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM "Business"
      WHERE "id" = NEW."businessId" AND "realm" <> NEW."realm"
    )
    THEN RAISE(ABORT, 'Order business must belong to the same realm')
  END;
END;

CREATE TRIGGER "Order_party_realm_guard_update"
BEFORE UPDATE ON "Order"
BEGIN
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM "User"
      WHERE "id" = NEW."buyerId" AND "realm" <> NEW."realm"
    )
    THEN RAISE(ABORT, 'Order buyer must belong to the same realm')
  END;

  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM "User"
      WHERE "id" = NEW."sellerId" AND "realm" <> NEW."realm"
    )
    THEN RAISE(ABORT, 'Order seller must belong to the same realm')
  END;

  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM "Business"
      WHERE "id" = NEW."businessId" AND "realm" <> NEW."realm"
    )
    THEN RAISE(ABORT, 'Order business must belong to the same realm')
  END;
END;

CREATE TRIGGER "Dispute_order_realm_guard_insert"
BEFORE INSERT ON "Dispute"
WHEN EXISTS (
  SELECT 1 FROM "Order"
  WHERE "id" = NEW."orderId" AND "realm" <> NEW."realm"
)
BEGIN
  SELECT RAISE(ABORT, 'Dispute must belong to the same realm as its order');
END;

CREATE TRIGGER "Dispute_order_realm_guard_update"
BEFORE UPDATE ON "Dispute"
WHEN EXISTS (
  SELECT 1 FROM "Order"
  WHERE "id" = NEW."orderId" AND "realm" <> NEW."realm"
)
BEGIN
  SELECT RAISE(ABORT, 'Dispute must belong to the same realm as its order');
END;

CREATE TRIGGER "Payment_order_realm_guard_insert"
BEFORE INSERT ON "Payment"
WHEN EXISTS (
  SELECT 1 FROM "Order"
  WHERE "id" = NEW."orderId" AND "realm" <> NEW."realm"
)
BEGIN
  SELECT RAISE(ABORT, 'Payment must belong to the same realm as its order');
END;

CREATE TRIGGER "Payment_order_realm_guard_update"
BEFORE UPDATE ON "Payment"
WHEN EXISTS (
  SELECT 1 FROM "Order"
  WHERE "id" = NEW."orderId" AND "realm" <> NEW."realm"
)
BEGIN
  SELECT RAISE(ABORT, 'Payment must belong to the same realm as its order');
END;

CREATE TRIGGER "Session_user_realm_guard_insert"
BEFORE INSERT ON "Session"
WHEN EXISTS (
  SELECT 1 FROM "User"
  WHERE "id" = NEW."userId" AND "realm" <> NEW."realm"
)
BEGIN
  SELECT RAISE(ABORT, 'Session must belong to the same realm as its user');
END;

CREATE TRIGGER "Session_user_realm_guard_update"
BEFORE UPDATE ON "Session"
WHEN EXISTS (
  SELECT 1 FROM "User"
  WHERE "id" = NEW."userId" AND "realm" <> NEW."realm"
)
BEGIN
  SELECT RAISE(ABORT, 'Session must belong to the same realm as its user');
END;

PRAGMA foreign_keys=ON;
