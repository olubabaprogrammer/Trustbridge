import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { Business, Inquiry, Order, User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

// The inquiry code uses its own client, so both must point at one temp file.
const database = vi.hoisted(() => ({ filePath: "" }));

vi.mock("@/server/repository/prisma/schema", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/server/repository/prisma/schema")
    >();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  database.filePath = path.join(
    tmpdir(),
    `trustbridge-inquiries-${randomUUID()}.sqlite`,
  );

  return { ...actual, prisma: actual.createPrismaClient(database.filePath) };
});

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  await import("@/server/repository/prisma/schema");

  return {
    ...actual,
    demoStore: actual.createDemoStore(
      database.filePath,
      "2026-11-06T12:00:00.000Z",
    ),
  };
});

import {
  GET as readInquiry,
  POST as sendMessage,
} from "@/app/api/inquiries/[id]/messages/route";
import {
  GET as listInquiries,
  POST as createInquiry,
} from "@/app/api/inquiries/route";
import { POST as createOrder } from "@/app/api/orders/route";
import { prisma } from "@/server/repository/prisma/schema";
import { closeAllDemoStores, demoStore } from "@/server/store";

const NOW = "2026-11-12T12:00:00.000Z";

function person(
  id: string,
  role: User["role"],
  realm: User["realm"],
  businessId: string | null = null,
): User {
  return {
    id,
    fullName: `Name ${id}`,
    email: `${id}@private.example`,
    role,
    businessId,
    realm,
    createdAt: NOW,
  };
}

const demoReviewer = person("usr_reviewer_kemi", "reviewer", "demo");
const demoBuyer = person("usr_buyer_david", "buyer", "demo");
const demoSeller = person("usr_seller_amara", "seller", "demo", "biz_amara");
const realBuyer = person("usr_real_buyer", "buyer", "real");
const otherRealBuyer = person("usr_real_other", "buyer", "real");
const realSeller = person("usr_real_seller", "seller", "real");
const otherRealSeller = person("usr_real_seller_2", "seller", "real");

function business(id: string, ownerId: string): Business {
  return {
    id,
    ownerId,
    name: `Studio ${id}`,
    category: "fashion",
    description: "Test studio.",
    location: "Lagos, Nigeria",
    realm: "real",
  };
}

function signIn(user: User | null) {
  auth.getSessionUser.mockResolvedValue(user);
}

function post(url: string, body: unknown): Request {
  return new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const at = (id: string) => ({ params: Promise.resolve({ id }) });
const read = (id: string) => readInquiry(new Request("http://localhost"), at(id));
const send = (id: string, message: unknown) =>
  sendMessage(post(`/api/inquiries/${id}/messages`, { message }), at(id));

async function startInquiry(buyer: User, businessId: string): Promise<Inquiry> {
  signIn(buyer);
  const response = await createInquiry(
    post("/api/inquiries", {
      businessId,
      itemTitle: "Agbada",
      description: "Navy, three pieces.",
      initialMessage: "PRIVATE MESSAGE",
    }),
  );
  expect(response.status).toBe(201);
  return ((await response.json()) as { inquiry: Inquiry }).inquiry;
}

async function listAs(user: User): Promise<Inquiry[]> {
  signIn(user);
  const response = await listInquiries();
  expect(response.status).toBe(200);
  return ((await response.json()) as { inquiries: Inquiry[] }).inquiries;
}

function orderBody(extra: Record<string, unknown>) {
  const date = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

  return {
    buyerId: "buyer-by-email",
    title: "Agbada",
    description: "Navy, three pieces.",
    quantity: "1",
    totalPrice: "90000",
    deliveryDeadline: date,
    acceptanceCriteria: "Fits the measurements.",
    cancellationTerms: "Before funding only.",
    refundTerms: "Through a dispute.",
    milestones: [{ title: "Complete order", amount: "90000", dueDate: date }],
    timeZone: "Africa/Lagos",
    ...extra,
  };
}

let real: Inquiry;
let demo: Inquiry;

beforeAll(async () => {
  await demoStore.getUsers();
  for (const user of [realBuyer, otherRealBuyer, realSeller, otherRealSeller]) {
    await demoStore.createUser(user, null);
  }
  await demoStore.createBusiness(business("biz_real", realSeller.id));
  await demoStore.createBusiness(business("biz_real_2", otherRealSeller.id));
  await demoStore.setUserBusinessId(realSeller.id, "biz_real");
  await demoStore.setUserBusinessId(otherRealSeller.id, "biz_real_2");
  realSeller.businessId = "biz_real";
  otherRealSeller.businessId = "biz_real_2";
});

beforeEach(async () => {
  await prisma.inquiry.deleteMany();
  real = await startInquiry(realBuyer, "biz_real");
  demo = await startInquiry(demoBuyer, "biz_amara");
});

afterAll(async () => {
  await prisma.$disconnect();
  await closeAllDemoStores();
});

describe("inquiry privacy", () => {
  it("hides real conversations from the demo reviewer", async () => {
    expect((await listAs(demoReviewer)).map((item) => item.id)).toEqual([
      demo.id,
    ]);

    const response = await read(real.id);
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("PRIVATE MESSAGE");
  });

  it("stops a reviewer posting in any conversation", async () => {
    signIn(demoReviewer);
    expect((await send(real.id, "hello")).status).toBe(404);
    expect((await send(demo.id, "hello")).status).toBe(403);
    expect(await prisma.inquiryMessage.count()).toBe(2);
  });

  it("hides conversations from people who are not in them", async () => {
    for (const user of [otherRealBuyer, otherRealSeller, demoBuyer]) {
      signIn(user);
      expect((await read(real.id)).status).toBe(404);
      expect((await send(real.id, "hello")).status).toBe(404);
      expect((await listAs(user)).map((item) => item.id)).not.toContain(real.id);
    }
  });

  it("requires a session", async () => {
    signIn(null);
    expect((await listInquiries()).status).toBe(401);
    expect((await read(real.id)).status).toBe(401);
    expect((await send(real.id, "hello")).status).toBe(401);
  });

  it("lets both participants read and reply without sharing emails", async () => {
    for (const user of [realBuyer, realSeller]) {
      signIn(user);
      const response = await read(real.id);
      expect(response.status).toBe(200);
      const text = await response.text();
      expect(text).toContain("PRIVATE MESSAGE");
      expect(text).not.toContain("@private.example");
      expect((await send(real.id, "A reply")).status).toBe(201);
      expect(JSON.stringify(await listAs(user))).not.toContain(
        "@private.example",
      );
    }
  });

  it("only lets buyers contact sellers on their own side", async () => {
    const attempt = (businessId: string) =>
      createInquiry(
        post("/api/inquiries", {
          businessId,
          itemTitle: "Agbada",
          description: "Navy.",
        }),
      );

    signIn(demoBuyer);
    expect((await attempt("biz_real")).status).toBe(404);
    signIn(realBuyer);
    expect((await attempt("biz_amara")).status).toBe(404);
    signIn(realSeller);
    expect((await attempt("biz_real_2")).status).toBe(403);
    signIn(demoReviewer);
    expect((await attempt("biz_amara")).status).toBe(403);
  });

  it("rejects malformed messages with a clear status", async () => {
    signIn(realBuyer);
    for (const message of ["  ", 42, { a: 1 }, "x".repeat(5001)]) {
      expect((await send(real.id, message)).status).toBe(400);
    }
  });
});

describe("orders created from an inquiry", () => {
  const create = (extra: Record<string, unknown>) =>
    createOrder(post("/api/orders", orderBody(extra)));

  it("links the order and takes the buyer from the inquiry", async () => {
    signIn(realSeller);
    const response = await create({ inquiryId: real.id });
    expect(response.status).toBe(201);
    const order = (await response.json()) as Order;
    expect(order.buyerId).toBe(realBuyer.id);

    const { inquiry } = (await (await read(real.id)).json()) as {
      inquiry: Inquiry;
    };
    expect(inquiry).toMatchObject({ status: "converted", orderId: order.id });

    expect((await create({ inquiryId: real.id })).status).toBe(409);
  });

  it("refuses another seller's inquiry", async () => {
    const before = (await demoStore.getOrders()).length;
    signIn(otherRealSeller);
    expect((await create({ inquiryId: real.id })).status).toBe(404);
    signIn(demoSeller);
    expect((await create({ inquiryId: real.id })).status).toBe(404);
    expect((await demoStore.getOrders()).length).toBe(before);
  });

  it("releases the inquiry if the order cannot be saved", async () => {
    const failure = vi
      .spyOn(demoStore, "createOrder")
      .mockRejectedValueOnce(new Error("disk full"));
    signIn(realSeller);
    await expect(create({ inquiryId: real.id })).rejects.toThrow("disk full");
    failure.mockRestore();

    expect(
      await prisma.inquiry.findUnique({ where: { id: real.id } }),
    ).toMatchObject({ status: "open", orderId: null });
  });

  it("clears demo inquiries on a demo reset and keeps real ones", async () => {
    await demoStore.resetDemoRealm(NOW);
    expect(
      (await prisma.inquiry.findMany()).map((inquiry) => inquiry.id),
    ).toEqual([real.id]);
    expect(await prisma.inquiryMessage.count()).toBe(1);
  });
});
