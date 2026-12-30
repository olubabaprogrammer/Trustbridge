import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { Dispute, Order, User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => undefined,
}));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");

  return {
    ...actual,
    demoStore: actual.createDemoStore(
      path.join(tmpdir(), `trustbridge-users-${randomUUID()}.sqlite`),
      "2026-11-06T12:00:00.000Z",
    ),
  };
});

import { GET as listDemoUsers } from "@/app/api/users/demo/route";
import { GET as listUsers } from "@/app/api/users/route";
import { closeAllDemoStores, demoStore } from "@/server/store";

const NOW = "2026-11-12T12:00:00.000Z";

function person(id: string, role: User["role"]): User {
  return {
    id,
    fullName: `Name ${id}`,
    email: `${id}@private.example`,
    role,
    businessId: null,
    realm: "real",
    createdAt: NOW,
  };
}

const buyer = person("usr_real_buyer", "buyer");
const seller = person("usr_real_seller", "seller");
const strangerBuyer = person("usr_real_stranger", "buyer");
const strangerSeller = person("usr_real_stranger_seller", "seller");
const reviewer = person("usr_real_reviewer", "reviewer");
const everyone = [buyer, seller, strangerBuyer, strangerSeller, reviewer];

const order: Order = {
  id: "ord_real_users",
  reference: "TB-REAL-USERS",
  buyerId: buyer.id,
  sellerId: seller.id,
  businessId: "biz_real_users",
  title: "Real order",
  description: "A real order.",
  quantity: 1,
  totalAmountKobo: 100_000,
  currency: "NGN",
  status: "awaiting_acceptance",
  version: 1,
  realm: "real",
  createdAt: NOW,
  updatedAt: NOW,
  agreement: null,
};

async function idsFor(user: User): Promise<string[]> {
  auth.getSessionUser.mockResolvedValue(user);
  const response = await listUsers();
  expect(response.status).toBe(200);

  return ((await response.json()) as User[]).map((item) => item.id).sort();
}

const ids = (users: User[]) => users.map((item) => item.id).sort();

beforeAll(async () => {
  for (const user of everyone) {
    await demoStore.createUser(user, null);
  }
  await demoStore.createBusiness({
    id: "biz_real_users",
    ownerId: seller.id,
    name: "Real Studio",
    category: "fashion",
    description: "Test studio.",
    location: "Lagos, Nigeria",
    realm: "real",
  });
  await demoStore.createOrder(order);
});

afterAll(closeAllDemoStores);

describe("users API privacy", () => {
  it("shows a new account only itself", async () => {
    expect(await idsFor(strangerBuyer)).toEqual([strangerBuyer.id]);
    expect(await idsFor(strangerSeller)).toEqual([strangerSeller.id]);
  });

  it("shows a buyer and seller each other", async () => {
    expect(await idsFor(buyer)).toEqual(ids([buyer, seller]));
    expect(await idsFor(seller)).toEqual(ids([buyer, seller]));
  });

  it("includes the reviewer once they take a dispute on the order", async () => {
    const dispute: Dispute = {
      id: "dsp_real_users",
      orderId: order.id,
      milestoneId: null,
      raisedBy: buyer.id,
      assignedReviewerId: reviewer.id,
      reasonCategory: "work_not_delivered",
      description: "Not delivered.",
      status: "under_review",
      responseDeadlineAt: NOW,
      heldAtOpeningKobo: 100_000,
      evidence: [],
      decision: null,
      outcome: null,
      version: 1,
      createdAt: NOW,
      updatedAt: NOW,
      resolvedAt: null,
    };
    await demoStore.createDispute(dispute);

    expect(await idsFor(buyer)).toEqual(ids([buyer, seller, reviewer]));
    expect(await idsFor(strangerBuyer)).toEqual([strangerBuyer.id]);
  });

  it("shows reviewers everyone on their own side only", async () => {
    expect(await idsFor(reviewer)).toEqual(ids(everyone));

    const kemi = await demoStore.getUser("usr_reviewer_kemi");
    const demoIds = await idsFor(kemi as User);
    expect(demoIds).toContain("usr_buyer_david");
    expect(demoIds.some((id) => id.startsWith("usr_real"))).toBe(false);
  });

  it("returns names without emails or account details", async () => {
    for (const user of [buyer, reviewer]) {
      auth.getSessionUser.mockResolvedValue(user);
      const rows = (await (await listUsers()).json()) as User[];
      for (const row of rows) {
        expect(Object.keys(row).sort()).toEqual(["fullName", "id", "role"]);
      }
    }
  });

  it("requires a session", async () => {
    auth.getSessionUser.mockResolvedValue(null);
    expect((await listUsers()).status).toBe(401);
  });

  it("lists only demo accounts for the demo login page", async () => {
    auth.getSessionUser.mockResolvedValue(buyer);
    const rows = (await (await listDemoUsers()).json()) as User[];
    expect(rows).toHaveLength(6);
    expect(rows.every((row) => row.realm === "demo")).toBe(true);
  });
});
