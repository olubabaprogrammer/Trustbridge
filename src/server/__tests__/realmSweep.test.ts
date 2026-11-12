import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { Business, Order, User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-realm-sweep-${randomUUID()}.sqlite`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

import { GET as getDispute } from "@/app/api/disputes/[id]/route";
import { POST as decideDispute } from "@/app/api/disputes/[id]/decide/route";
import { POST as disputeEvidence } from "@/app/api/disputes/[id]/evidence/route";
import { POST as takeDispute } from "@/app/api/disputes/[id]/take/route";
import { POST as withdrawDispute } from "@/app/api/disputes/[id]/withdraw/route";
import { POST as orderAction } from "@/app/api/orders/[id]/actions/route";
import { GET as orderDisputes } from "@/app/api/orders/[id]/disputes/route";
import { POST as openOrderDispute } from "@/app/api/orders/[id]/disputes/route";
import { GET as orderEvidence } from "@/app/api/orders/[id]/evidence/route";
import { POST as fundOrder } from "@/app/api/orders/[id]/fund/route";
import { GET as getOrder } from "@/app/api/orders/[id]/route";
import { PATCH as patchOrder } from "@/app/api/orders/[id]/route";
import { POST as simulatePayment } from "@/app/api/payments/simulate/route";
import { GET as getPayment } from "@/app/api/payments/[id]/route";
import { GET as getLedger } from "@/app/api/payments/ledger/route";
import { GET as getTrackRecord } from "@/app/api/seller/track-record/route";
import { demoStore, closeAllDemoStores } from "@/server/store";

const NOW = "2026-11-12T12:00:00.000Z";
const MISSING_ORDER = "ord_missing_sweep";
const MISSING_DISPUTE = "dis_missing_sweep";
const MISSING_PAYMENT = "pay_missing_sweep";
const MISSING_SELLER = "usr_missing_sweep";
const DEMO_ORDER = "ord_1001";
const DEMO_DISPUTE = "dis_1005";
const DEMO_PAYMENT = "pay_seed_1003_funding";
const DEMO_SELLER = "usr_seller_amara";

const realBuyer: User = {
  id: "usr_real_sweep_buyer",
  fullName: "Real Sweep Buyer",
  email: "sweep-buyer@real.example",
  role: "buyer",
  businessId: null,
  realm: "real",
  createdAt: NOW,
};
const realSeller: User = {
  id: "usr_real_sweep_seller",
  fullName: "Real Sweep Seller",
  email: "sweep-seller@real.example",
  role: "seller",
  businessId: null,
  realm: "real",
  createdAt: NOW,
};
const realReviewer: User = {
  id: "usr_real_sweep_reviewer",
  fullName: "Real Sweep Reviewer",
  email: "sweep-reviewer@real.example",
  role: "reviewer",
  businessId: null,
  realm: "real",
  createdAt: NOW,
};
const demoBuyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};
const demoSeller: User = {
  id: DEMO_SELLER,
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
};
const demoReviewer: User = {
  id: "usr_reviewer_kemi",
  fullName: "Kemi Lawal",
  email: "kemi@trustbridge.example",
  role: "reviewer",
  businessId: null,
  realm: "demo",
  createdAt: "2025-07-01T07:00:00.000Z",
};

const realBusiness: Business = {
  id: "biz_real_sweep",
  ownerId: realSeller.id,
  name: "Real Sweep Studio",
  category: "fashion",
  description: "Sweep test business.",
  location: "Lagos, Nigeria",
  realm: "real",
};
const realOrder: Order = {
  id: "ord_real_sweep",
  reference: "TB-REAL-SWEEP",
  buyerId: realBuyer.id,
  sellerId: realSeller.id,
  businessId: realBusiness.id,
  title: "Real sweep order",
  description: "Sweep test order.",
  quantity: 1,
  totalAmountKobo: 100_000,
  currency: "NGN",
  status: "disputed",
  version: 1,
  realm: "real",
  createdAt: NOW,
  updatedAt: NOW,
  agreement: null,
};
const realDeclineOrder: Order = {
  ...realOrder,
  id: "ord_real_decline",
  reference: "TB-REAL-DECLINE",
  status: "awaiting_acceptance",
};

const REAL_PAYMENT = "pay_real_sweep";

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

function jsonRequest(path: string, body: unknown): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function plainRequest(path: string, method = "POST"): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "PATCH" ? "{}" : undefined,
  });
}

type SweepCase = {
  name: string;
  realUser: User;
  demoUser: User;
  call: (id: string) => Promise<Response>;
  crossId: string;
  missingId: string;
  userId: (user: User) => string;
};

const cases: SweepCase[] = [
  {
    name: "GET /api/orders/[id]",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) => getOrder(new Request(`http://localhost/api/orders/${id}`), context(id)),
    crossId: DEMO_ORDER,
    missingId: MISSING_ORDER,
    userId: () => "order",
  },
  {
    name: "PATCH /api/orders/[id]",
    realUser: realSeller,
    demoUser: demoSeller,
    call: (id) => patchOrder(plainRequest(`/api/orders/${id}`, "PATCH"), context(id)),
    crossId: DEMO_ORDER,
    missingId: MISSING_ORDER,
    userId: () => "order",
  },
  {
    name: "POST /api/orders/[id]/actions",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) =>
      orderAction(
        jsonRequest(`/api/orders/${id}/actions`, { type: "accept_agreement" }),
        context(id),
      ),
    crossId: DEMO_ORDER,
    missingId: MISSING_ORDER,
    userId: () => "order",
  },
  {
    name: "GET /api/orders/[id]/disputes",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) => orderDisputes(new Request(`http://localhost/api/orders/${id}/disputes`), context(id)),
    crossId: DEMO_ORDER,
    missingId: MISSING_ORDER,
    userId: () => "order",
  },
  {
    name: "POST /api/orders/[id]/disputes",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) =>
      openOrderDispute(
        jsonRequest(`/api/orders/${id}/disputes`, {
          reasonCategory: "other",
          description: "Test dispute.",
        }),
        context(id),
      ),
    crossId: DEMO_ORDER,
    missingId: MISSING_ORDER,
    userId: () => "order",
  },
  {
    name: "GET /api/orders/[id]/evidence",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) => orderEvidence(new Request(`http://localhost/api/orders/${id}/evidence`), context(id)),
    crossId: DEMO_ORDER,
    missingId: MISSING_ORDER,
    userId: () => "order",
  },
  {
    name: "POST /api/orders/[id]/fund",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) => fundOrder(plainRequest(`/api/orders/${id}/fund`), context(id)),
    crossId: DEMO_ORDER,
    missingId: MISSING_ORDER,
    userId: () => "order",
  },
  {
    name: "GET /api/disputes/[id]",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) => getDispute(new Request(`http://localhost/api/disputes/${id}`), context(id)),
    crossId: DEMO_DISPUTE,
    missingId: MISSING_DISPUTE,
    userId: () => "dispute",
  },
  {
    name: "POST /api/disputes/[id]/decide",
    realUser: realReviewer,
    demoUser: demoReviewer,
    call: (id) =>
      decideDispute(
        jsonRequest(`/api/disputes/${id}/decide`, {
          action: "release",
          explanation: "Test decision.",
          amountKobo: 1,
        }),
        context(id),
      ),
    crossId: DEMO_DISPUTE,
    missingId: MISSING_DISPUTE,
    userId: () => "dispute",
  },
  {
    name: "POST /api/disputes/[id]/evidence",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) =>
      disputeEvidence(
        jsonRequest(`/api/disputes/${id}/evidence`, { description: "Test evidence." }),
        context(id),
      ),
    crossId: DEMO_DISPUTE,
    missingId: MISSING_DISPUTE,
    userId: () => "dispute",
  },
  {
    name: "POST /api/disputes/[id]/take",
    realUser: realReviewer,
    demoUser: demoReviewer,
    call: (id) => takeDispute(plainRequest(`/api/disputes/${id}/take`), context(id)),
    crossId: DEMO_DISPUTE,
    missingId: MISSING_DISPUTE,
    userId: () => "dispute",
  },
  {
    name: "POST /api/disputes/[id]/withdraw",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) => withdrawDispute(plainRequest(`/api/disputes/${id}/withdraw`), context(id)),
    crossId: DEMO_DISPUTE,
    missingId: MISSING_DISPUTE,
    userId: () => "dispute",
  },
  {
    name: "GET /api/payments/[id]",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) => getPayment(new Request(`http://localhost/api/payments/${id}`), context(id)),
    crossId: DEMO_PAYMENT,
    missingId: MISSING_PAYMENT,
    userId: () => "payment",
  },
  {
    name: "GET /api/payments/ledger",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) => getLedger(new Request(`http://localhost/api/payments/ledger?orderId=${id}`)),
    crossId: DEMO_ORDER,
    missingId: MISSING_ORDER,
    userId: () => "order",
  },
  {
    name: "GET /api/seller/track-record",
    realUser: realSeller,
    demoUser: demoSeller,
    call: (id) => getTrackRecord(new Request(`http://localhost/api/seller/track-record?sellerId=${id}`)),
    crossId: DEMO_SELLER,
    missingId: MISSING_SELLER,
    userId: () => "seller",
  },
  {
    name: "POST /api/payments/simulate",
    realUser: realBuyer,
    demoUser: demoBuyer,
    call: (id) =>
      simulatePayment(
        jsonRequest("/api/payments/simulate", { paymentId: id, status: "succeeded" }),
      ),
    crossId: DEMO_PAYMENT,
    missingId: MISSING_PAYMENT,
    userId: () => "payment",
  },
];

beforeAll(async () => {
  vi.stubEnv("PAYMENT_PROVIDER", "simulated");
  await demoStore.createUser(realBuyer, null);
  await demoStore.createUser(realSeller, null);
  await demoStore.createUser(realReviewer, null);
  await demoStore.createBusiness(realBusiness);
  await demoStore.setUserBusinessId(realSeller.id, realBusiness.id);
  await demoStore.createOrder(realOrder);
  await demoStore.createOrder(realDeclineOrder);
  await demoStore.createPayment({
    id: REAL_PAYMENT,
    orderId: realOrder.id,
    milestoneId: null,
    type: "funding",
    amountKobo: 100_000,
    currency: "NGN",
    status: "succeeded",
    reference: "pay_real_sweep_ref",
    eventId: null,
    simulated: true,
    createdAt: NOW,
  });
  await demoStore.createDispute({
    id: "dis_real_sweep",
    orderId: realOrder.id,
    milestoneId: null,
    raisedBy: realBuyer.id,
    assignedReviewerId: realReviewer.id,
    reasonCategory: "other",
    description: "Sweep dispute.",
    status: "under_review",
    responseDeadlineAt: NOW,
    heldAtOpeningKobo: 0,
    evidence: [],
    decision: null,
    outcome: null,
    version: 1,
    createdAt: NOW,
    updatedAt: NOW,
    resolvedAt: null,
  });
});

beforeEach(() => {
  auth.getSessionUser.mockReset();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await closeAllDemoStores();
});

describe("real order decline", () => {
  it("lets the real buyer decline an awaiting-agreement order", async () => {
    auth.getSessionUser.mockResolvedValue(realBuyer);

    const response = await orderAction(
      jsonRequest(`/api/orders/${realDeclineOrder.id}/actions`, {
        type: "decline_agreement",
      }),
      context(realDeclineOrder.id),
    );

    expect(response.status).toBe(200);
    expect((await demoStore.getOrder(realDeclineOrder.id))?.status).toBe(
      "cancelled",
    );
  });
});

describe("realm sweep", () => {
  it.each(cases)("$name returns the same not-found response across realms", async (testCase) => {
    auth.getSessionUser.mockResolvedValueOnce(testCase.realUser);
    const realCross = await testCase.call(testCase.crossId);
    const realCrossBody = await realCross.text();

    auth.getSessionUser.mockResolvedValueOnce(testCase.realUser);
    const realMissing = await testCase.call(testCase.missingId);
    const realMissingBody = await realMissing.text();

    expect(realCross.status, `${testCase.name} status`).toBe(realMissing.status);
    expect(realCrossBody, `${testCase.name} body`).toBe(realMissingBody);

    const realDisputeId = "dis_real_sweep";
    const realTargetId =
      testCase.userId(testCase.realUser) === "dispute"
        ? realDisputeId
        : testCase.userId(testCase.realUser) === "payment"
          ? REAL_PAYMENT
          : testCase.userId(testCase.realUser) === "seller"
            ? realSeller.id
            : realOrder.id;

    auth.getSessionUser.mockResolvedValueOnce(testCase.demoUser);
    const demoCross = await testCase.call(realTargetId);
    const demoCrossBody = await demoCross.text();

    auth.getSessionUser.mockResolvedValueOnce(testCase.demoUser);
    const demoMissing = await testCase.call(testCase.missingId);
    const demoMissingBody = await demoMissing.text();

    expect(demoCross.status, `${testCase.name} reverse status`).toBe(
      demoMissing.status,
    );
    expect(demoCrossBody, `${testCase.name} reverse body`).toBe(
      demoMissingBody,
    );
  });
});
