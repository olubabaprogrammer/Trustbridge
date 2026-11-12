import type {
  AuditLogEntry,
  Milestone,
  Order,
  OrderAgreement,
  UserRole,
} from "../../types";

import type { TransitionActor } from "../orderStateMachine";

export const NOW = "2026-11-06T12:00:00.000Z";

export const buyerActor: TransitionActor = {
  id: "usr_buyer",
  role: "buyer",
};

export const sellerActor: TransitionActor = {
  id: "usr_seller",
  role: "seller",
};

export const reviewerActor: TransitionActor = {
  id: "usr_reviewer",
  role: "reviewer",
};

export function actorWithRole(
  id: string,
  role: UserRole,
): TransitionActor {
  return { id, role };
}

export function makeMilestone(
  overrides: Partial<Milestone> = {},
): Milestone {
  return {
    id: "ms_1",
    agreementId: "agr_test",
    orderId: "ord_test",
    position: 1,
    title: "Milestone 1",
    description: "Test milestone",
    amountKobo: 100_000,
    dueDate: "2026-12-01T00:00:00.000Z",
    status: "pending",
    submittedAt: null,
    approvedAt: null,
    ...overrides,
  };
}

export function makeAgreement(
  overrides: Partial<OrderAgreement> = {},
): OrderAgreement {
  return {
    id: "agr_test",
    orderId: "ord_test",
    acceptanceCriteria: "Test acceptance criteria",
    cancellationTerms: "Test cancellation terms",
    refundTerms: "Test refund terms",
    deliveryDeadline: "2026-12-31T23:59:59.999Z",
    createdBySellerAt: "2026-10-01T00:00:00.000Z",
    acceptedByBuyerAt: null,
    milestones: [makeMilestone()],
    ...overrides,
  };
}

export function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: "ord_test",
    reference: "TB-TEST-1001",
    buyerId: buyerActor.id,
    sellerId: sellerActor.id,
    businessId: "biz_test",
    title: "Test order",
    description: "Test order",
    quantity: 1,
    totalAmountKobo: 100_000,
    currency: "NGN",
    status: "draft",
    realm: "demo",
    version: 1,
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    agreement: makeAgreement(),
    ...overrides,
  };
}

export function makeAuditEntry(
  overrides: Partial<AuditLogEntry> = {},
): AuditLogEntry {
  return {
    id: "aud_existing",
    orderId: "ord_test",
    actorId: sellerActor.id,
    actorRole: "seller",
    action: "agreement.sent",
    event: "send_agreement",
    description: "Existing audit entry",
    milestoneId: null,
    fromStatus: null,
    toStatus: "draft",
    createdAt: "2026-10-01T00:00:00.000Z",
    ...overrides,
  };
}
