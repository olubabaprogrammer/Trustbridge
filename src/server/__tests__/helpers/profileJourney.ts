import { expect, vi } from "vitest";

import { getSessionUser } from "@/lib/session";
import {
  GET as getProfileRoute,
} from "@/app/api/sellers/[businessId]/profile/route";
import {
  GET as getTrackRecordRoute,
} from "@/app/api/seller/track-record/route";
import { POST as confirmDeliveryRoute } from "@/app/api/orders/[id]/actions/route";
import { POST as openDisputeRoute } from "@/app/api/orders/[id]/disputes/route";
import { POST as evidenceRoute } from "@/app/api/disputes/[id]/evidence/route";
import { POST as takeRoute } from "@/app/api/disputes/[id]/take/route";
import { POST as decideRoute } from "@/app/api/disputes/[id]/decide/route";
import { demoStore } from "@/server/store";
import type { User } from "@/types";
import type {
  PublicSellerProfile,
  SellerTrackRecord,
} from "@/types/sellers";

export const NOW = "2026-11-06T12:00:00.000Z";
export const SECRET = "test-payment-webhook-secret";

export const amara: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
};
export const tunde: User = {
  id: "usr_seller_tunde",
  fullName: "Tunde Balogun",
  email: "tunde@tundestudio.example",
  role: "seller",
  businessId: "biz_tunde",
  realm: "demo",
  createdAt: "2025-08-19T10:00:00.000Z",
};
export const chiamaka: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};
export const david: User = {
  id: "usr_buyer_david",
  fullName: "David Adeyemi",
  email: "david.adeyemi@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2025-12-02T09:45:00.000Z",
};
export const kemi: User = {
  id: "usr_reviewer_kemi",
  fullName: "Kemi Lawal",
  email: "kemi@trustbridge.example",
  role: "reviewer",
  businessId: null,
  realm: "demo",
  createdAt: "2025-07-01T07:00:00.000Z",
};

export function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

export function jsonRequest(path: string, body: unknown) {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function publicProfile(businessId: string) {
  const response = await getProfileRoute(
    new Request(`http://localhost/api/sellers/${businessId}/profile`),
    { params: Promise.resolve({ businessId }) },
  );
  const body = (await response.json()) as PublicSellerProfile;

  expect(response.status).toBe(200);
  return body;
}

export async function trackRecord(user: User, sellerId?: string) {
  vi.mocked(getSessionUser).mockResolvedValue(user);
  const response = await getTrackRecordRoute(
    new Request(
      `http://localhost/api/seller/track-record${
        sellerId ? `?sellerId=${sellerId}` : ""
      }`,
    ),
  );
  const body = (await response.json()) as SellerTrackRecord;

  expect(response.status).toBe(200);
  return body;
}

export async function confirmDelivery(orderId: string, buyer: User) {
  vi.mocked(getSessionUser).mockResolvedValue(buyer);
  return confirmDeliveryRoute(
    jsonRequest(`/api/orders/${orderId}/actions`, {
      type: "confirm_delivery",
    }),
    context(orderId),
  );
}

export async function openDisputeOnThirdOrder() {
  vi.mocked(getSessionUser).mockResolvedValue(chiamaka);
  const response = await openDisputeRoute(
    jsonRequest("/api/orders/ord_1003/disputes", {
      reasonCategory: "work_not_delivered",
      description: "The remaining work was not delivered.",
    }),
    context("ord_1003"),
  );

  expect(response.status).toBe(201);
  const body = (await response.json()) as { dispute: { id: string } };
  return body.dispute.id;
}

export async function addSellerEvidence(disputeId: string) {
  vi.mocked(getSessionUser).mockResolvedValue(amara);
  const response = await evidenceRoute(
    jsonRequest(`/api/disputes/${disputeId}/evidence`, {
      description: "The seller's account of the work.",
    }),
    context(disputeId),
  );

  expect(response.status).toBe(200);
}

export async function takeAndDecide(disputeId: string, body: unknown) {
  vi.mocked(getSessionUser).mockResolvedValue(kemi);
  const taken = await takeRoute(
    new Request(`http://localhost/api/disputes/${disputeId}/take`, {
      method: "POST",
    }),
    context(disputeId),
  );
  expect(taken.status).toBe(200);

  return decideRoute(
    jsonRequest(`/api/disputes/${disputeId}/decide`, body),
    context(disputeId),
  );
}

export async function resetStore() {
  await demoStore.reset(NOW);
}
