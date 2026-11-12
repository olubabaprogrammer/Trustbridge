// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Order, User } from "@/types";

const auth = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/session", () => ({ getSessionUser: auth.getSessionUser }));

vi.mock("@/server/store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/store")>();
  const { randomUUID } = await import("node:crypto");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const filePath = path.join(
    tmpdir(),
    `trustbridge-evidence-roundtrip-${randomUUID()}.json`,
  );

  return {
    ...actual,
    demoStore: actual.createDemoStore(filePath, "2026-11-06T12:00:00.000Z"),
  };
});

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "ord_1003" }),
  useRouter: () => router,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { POST as submitEvidenceAction } from "@/app/api/orders/[id]/actions/route";
import { GET as getEvidenceRoute } from "@/app/api/orders/[id]/evidence/route";
import { GET as getOrderRoute } from "@/app/api/orders/[id]/route";
import { GET as getPaymentsRoute } from "@/app/api/payments/route";
import { GET as getSessionRoute } from "@/app/api/session/route";
import { GET as getUsersRoute } from "@/app/api/users/route";
import { OrderDetailView } from "@/components/orders/OrderDetailView";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";
import { demoStore } from "@/server/store";

const seller: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
};

const buyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};

const unrelatedSeller: User = {
  id: "usr_seller_tunde",
  fullName: "Tunde Balogun",
  email: "tunde@tundestudio.example",
  role: "seller",
  businessId: "biz_tunde",
  realm: "demo",
  createdAt: "2025-08-19T10:00:00.000Z",
};

const orderId = "ord_1003";
const milestoneId = "ms_1003_2";
const evidenceNote = "Final photos attached.";
const evidenceUrl = "https://example.com/evidence.jpg";

function routeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function makeMilestonePending() {
  const order = await demoStore.getOrder(orderId);

  if (!order?.agreement) {
    throw new Error("Expected the seeded order to have an agreement.");
  }

  const updated: Order = {
    ...order,
    agreement: {
      ...order.agreement,
      milestones: order.agreement.milestones.map((milestone) =>
        milestone.id === milestoneId
          ? {
              ...milestone,
              status: "pending" as const,
              submittedAt: null,
              approvedAt: null,
            }
          : milestone,
      ),
    },
  };

  await demoStore.updateOrder(updated, order.version);
}

async function submitEvidence() {
  const response = await submitEvidenceAction(
    new Request(`http://localhost/api/orders/${orderId}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "submit_milestone",
        milestoneId,
        evidence: { note: evidenceNote, url: evidenceUrl },
      }),
    }),
    routeContext(orderId),
  );

  expect(response.status).toBe(200);
  return response;
}

async function getEvidence() {
  return getEvidenceRoute(
    new Request(`http://localhost/api/orders/${orderId}/evidence`),
    routeContext(orderId),
  );
}

const fetchMock = vi.fn(
  async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const url = new URL(raw, "http://localhost");
    const request = new Request(url, init);

    if (url.pathname === "/api/session") {
      return getSessionRoute();
    }

    if (url.pathname === "/api/users") {
      return getUsersRoute();
    }

    if (url.pathname === `/api/orders/${orderId}`) {
      return getOrderRoute(request, routeContext(orderId));
    }

    if (url.pathname === `/api/orders/${orderId}/evidence`) {
      return getEvidenceRoute(request, routeContext(orderId));
    }

    if (url.pathname === `/api/orders/${orderId}/actions`) {
      return submitEvidenceAction(request, routeContext(orderId));
    }

    if (url.pathname === "/api/payments") {
      return getPaymentsRoute(request);
    }

    return new Response(JSON.stringify({ error: "Not found." }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  },
);

beforeEach(async () => {
  vi.clearAllMocks();
  auth.getSessionUser.mockResolvedValue(seller);
  await demoStore.reset("2026-11-06T12:00:00.000Z");
  await makeMilestonePending();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("evidence round trip", () => {
  it("submits evidence, returns it as an array, and renders it on the detail page", async () => {
    const actionResponse = await submitEvidence();
    const actionBody = (await actionResponse.json()) as {
      evidence: { milestoneId: string; description: string };
    };

    expect(actionBody.evidence.milestoneId).toBe(milestoneId);

    const evidenceResponse = await getEvidence();
    const evidenceBody = (await evidenceResponse.json()) as Array<{
      milestoneId: string;
      description: string;
      url: string | null;
    }>;

    expect(evidenceResponse.status).toBe(200);
    expect(Array.isArray(evidenceBody)).toBe(true);
    expect(evidenceBody).toHaveLength(1);
    expect(evidenceBody[0].milestoneId).toBe(milestoneId);
    expect(evidenceBody[0].description).toBe(evidenceNote);
    expect(evidenceBody[0].url).toBe(evidenceUrl);

    render(
      <CurrentUserProvider>
        <OrderDetailView />
      </CurrentUserProvider>,
    );

    expect(await screen.findByText("Ankara Two-Piece")).toBeTruthy();

    const milestone = screen.getByText("Sewing and finishing").closest("li");

    expect(milestone).not.toBeNull();
    expect(within(milestone as HTMLElement).getByText(evidenceNote)).toBeTruthy();
    expect(
      within(milestone as HTMLElement).getByText(
        "Evidence is a claim by the seller, not proof.",
      ),
    ).toBeTruthy();
    expect(within(milestone as HTMLElement).getByText(evidenceUrl)).toBeTruthy();
  });

  it("lets the buyer on the order see the evidence", async () => {
    await submitEvidence();

    auth.getSessionUser.mockResolvedValue(buyer);

    const response = await getEvidence();
    const body = (await response.json()) as Array<{ description: string }>;

    expect(response.status).toBe(200);
    expect(body).toHaveLength(1);
    expect(body[0].description).toBe(evidenceNote);
  });

  it("returns 403 for an unrelated user", async () => {
    auth.getSessionUser.mockResolvedValue(unrelatedSeller);

    const response = await getEvidence();

    expect(response.status).toBe(403);
  });
});
