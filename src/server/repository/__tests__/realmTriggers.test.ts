import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Business, Order, User } from "@/types";
import { openReadOnlyDatabase } from "../prisma/schema";
import {
  createTempPrisma,
  removeTempPrisma,
  type TempPrisma,
} from "./prismaTestUtils";

const NOW = "2026-11-12T12:00:00.000Z";

let temp: TempPrisma;
let db: ReturnType<typeof openReadOnlyDatabase>;

const realBuyer: User = {
  id: "usr_real_trigger_buyer",
  fullName: "Real Trigger Buyer",
  email: "trigger-buyer@real.example",
  role: "buyer",
  businessId: null,
  realm: "real",
  createdAt: NOW,
};

const realSeller: User = {
  id: "usr_real_trigger_seller",
  fullName: "Real Trigger Seller",
  email: "trigger-seller@real.example",
  role: "seller",
  businessId: null,
  realm: "real",
  createdAt: NOW,
};

const realBusiness: Business = {
  id: "biz_real_trigger",
  ownerId: realSeller.id,
  name: "Real Trigger Studio",
  category: "fashion",
  description: "Trigger test business.",
  location: "Lagos, Nigeria",
  realm: "real",
};

const realOrder: Order = {
  id: "ord_real_trigger",
  reference: "TB-REAL-TRIGGER",
  buyerId: realBuyer.id,
  sellerId: realSeller.id,
  businessId: realBusiness.id,
  title: "Real trigger order",
  description: "Trigger test order.",
  quantity: 1,
  totalAmountKobo: 100_000,
  currency: "NGN",
  status: "draft",
  version: 1,
  realm: "real",
  createdAt: NOW,
  updatedAt: NOW,
  agreement: null,
};

beforeAll(async () => {
  temp = await createTempPrisma("2026-11-01T00:00:00.000Z");
  db = openReadOnlyDatabase(temp.filePath);

  await temp.repository.createUser(realBuyer, null);
  await temp.repository.createUser(realSeller, null);
  await temp.repository.createBusiness(realBusiness);
  await temp.repository.setUserBusinessId(realSeller.id, realBusiness.id);
  await temp.repository.createOrder(realOrder);
});

afterAll(async () => {
  db?.close();
  await temp?.repository.close();
  if (temp) {
    removeTempPrisma(temp);
  }
});

const crossRealmInserts = [
  {
    name: "User business realm trigger",
    sql: `INSERT INTO "User" ("id","fullName","email","role","businessId","realm","passwordHash","createdAt")
      VALUES ('usr_cross_user','Cross User','cross-user@real.example','seller','biz_amara','real',NULL,'${NOW}')`,
    error: "User business must belong to the same realm and user",
  },
  {
    name: "Business owner realm trigger",
    sql: `INSERT INTO "Business" ("id","ownerId","name","category","description","location","realm")
      VALUES ('biz_cross','usr_seller_amara','Cross Business','fashion','x','Lagos','real')`,
    error: "Business owner must belong to the same realm",
  },
  {
    name: "Order party realm trigger",
    sql: `INSERT INTO "Order" ("id","reference","buyerId","sellerId","businessId","title","description","quantity","totalAmountKobo","currency","status","version","realm","createdAt","updatedAt")
      VALUES ('ord_cross','TB-CROSS','${realBuyer.id}','usr_seller_amara','${realBusiness.id}','Cross order','x',1,1000,'NGN','draft',1,'real','${NOW}','${NOW}')`,
    error: "Order seller must belong to the same realm",
  },
  {
    name: "Dispute order realm trigger",
    sql: `INSERT INTO "Dispute" ("id","orderId","milestoneId","raisedBy","assignedReviewerId","reasonCategory","description","status","responseDeadlineAt","heldAtOpeningKobo","outcome","version","realm","createdAt","updatedAt","resolvedAt")
      VALUES ('dis_cross','ord_1001',NULL,'${realBuyer.id}',NULL,'other','x','open','${NOW}',0,NULL,1,'real','${NOW}','${NOW}',NULL)`,
    error: "Dispute must belong to the same realm as its order",
  },
  {
    name: "Payment order realm trigger",
    sql: `INSERT INTO "Payment" ("id","orderId","milestoneId","type","amountKobo","currency","status","reference","eventId","idempotencyKey","simulated","realm","createdAt")
      VALUES ('pay_cross','ord_1001',NULL,'funding',1000,'NGN','pending','pay_cross_ref',NULL,NULL,1,'real','${NOW}')`,
    error: "Payment must belong to the same realm as its order",
  },
  {
    name: "Session user realm trigger",
    sql: `INSERT INTO "Session" ("id","userId","realm","tokenHash","createdAt","expiresAt")
      VALUES ('ses_cross','usr_buyer_chiamaka','real','hash_cross','${NOW}','${NOW}')`,
    error: "Session must belong to the same realm as its user",
  },
];

describe("direct SQL realm triggers", () => {
  it.each(crossRealmInserts)("$name rejects the insert", ({ sql, error }) => {
    expect(() => db.prepare(sql).run()).toThrow(error);
  });
});
