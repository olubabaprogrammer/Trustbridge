// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/client";
import { OrderDetailView } from "@/components/orders/OrderDetailView";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";
import { orders } from "@/data/orders";
import { formatDateTime } from "@/lib/format";
import type {
  EvidenceItem,
  Order,
  User,
} from "@/types";

const router = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
}));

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
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  demoLogout: vi.fn(),
}));

vi.mock("@/api/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/auth")>();
  return {
    ...actual,
    getSession: authMocks.getSession,
    demoLogout: authMocks.demoLogout,
  };
});

const orderMocks = vi.hoisted(() => ({
  getOrder: vi.fn(),
  getEvidenceByOrderId: vi.fn(),
  applyOrderAction: vi.fn(),
}));

vi.mock("@/api/orders", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/orders")>();
  return {
    ...actual,
    getOrder: orderMocks.getOrder,
    getEvidenceByOrderId: orderMocks.getEvidenceByOrderId,
    applyOrderAction: orderMocks.applyOrderAction,
  };
});

const paymentMocks = vi.hoisted(() => ({
  getPaymentsByOrderId: vi.fn(),
  getOrderLedger: vi.fn(),
}));

vi.mock("@/api/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/payments")>();
  return {
    ...actual,
    getPaymentsByOrderId: paymentMocks.getPaymentsByOrderId,
    getOrderLedger: paymentMocks.getOrderLedger,
  };
});

const userMocks = vi.hoisted(() => ({ getUsers: vi.fn() }));

vi.mock("@/api/users", () => ({ getUsers: userMocks.getUsers }));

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

const order = orders.find((item) => item.id === "ord_1003");

beforeEach(async () => {
  vi.clearAllMocks();
  authMocks.getSession.mockResolvedValue(seller);
  authMocks.demoLogout.mockResolvedValue(undefined);
  userMocks.getUsers.mockResolvedValue([seller]);
  orderMocks.getOrder.mockResolvedValue(order);
  orderMocks.getEvidenceByOrderId.mockResolvedValue([]);
  paymentMocks.getPaymentsByOrderId.mockResolvedValue([]);
  paymentMocks.getOrderLedger.mockResolvedValue({
    orderId: "ord_1003",
    summary: {
      fundedKobo: 0,
      releasedKobo: 0,
      refundedKobo: 0,
      heldKobo: 0,
    },
    entries: [],
  });
});

afterEach(async () => {
  cleanup();
});

function renderDetail() {
  return render(
    <CurrentUserProvider>
      <OrderDetailView />
    </CurrentUserProvider>,
  );
}

describe("order detail secondary data", () => {
  it("shows the order and a payments error when payments fail", async () => {
    paymentMocks.getPaymentsByOrderId.mockRejectedValue(
      new ApiError(404, "Payment list not found."),
    );

    renderDetail();

    expect(await screen.findByText("Ankara Two-Piece")).toBeTruthy();
    expect(screen.queryByText("Order not found")).toBeNull();
    expect(
      screen.getByText("Couldn't load payments, try again."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("shows the order when evidence fails", async () => {
    orderMocks.getEvidenceByOrderId.mockRejectedValue(
      new Error("Evidence failed."),
    );

    renderDetail();

    expect(await screen.findByText("Ankara Two-Piece")).toBeTruthy();
    expect(screen.queryByText("Order not found")).toBeNull();
  });

  it("shows every submission, dates and the latest change request", async () => {
    if (!order) {
      throw new Error("Expected the seeded order.");
    }

    const evidence: EvidenceItem[] = [
      {
        id: "evi_1003_2_1",
        orderId: "ord_1003",
        milestoneId: "ms_1003_2",
        submittedBy: seller.id,
        type: "note",
        title: "Sewing and finishing",
        description: "Evidence A",
        url: null,
        createdAt: "2026-11-05T09:00:00.000Z",
      },
      {
        id: "evi_1003_2_2",
        orderId: "ord_1003",
        milestoneId: "ms_1003_2",
        submittedBy: seller.id,
        type: "note",
        title: "Sewing and finishing",
        description: "Evidence B",
        url: null,
        createdAt: "2026-11-06T09:00:00.000Z",
      },
    ];
    const orderWithChanges: Order = {
      ...order,
      auditLog: [
        {
          id: "aud_request_1",
          orderId: "ord_1003",
          actorId: buyer.id,
          actorRole: "buyer",
          action: "milestone.changes_requested",
          event: "request_milestone_changes",
          description:
            'Buyer requested changes to milestone "Sewing and finishing": The hem is unfinished.',
          milestoneId: "ms_1003_2",
          fromStatus: "in_progress",
          toStatus: "in_progress",
          reason: "The hem is unfinished.",
          createdAt: "2026-11-06T12:00:00.000Z",
        },
      ],
    };

    orderMocks.getOrder.mockResolvedValue(orderWithChanges);
    orderMocks.getEvidenceByOrderId.mockResolvedValue(evidence);
    userMocks.getUsers.mockResolvedValue([seller, buyer]);

    renderDetail();

    expect(await screen.findByText("Ankara Two-Piece")).toBeTruthy();
    expect(screen.getByText("Submission 1")).toBeTruthy();
    expect(screen.getByText("Submission 2")).toBeTruthy();
    expect(screen.getByText("Evidence A")).toBeTruthy();
    expect(screen.getByText("Evidence B")).toBeTruthy();
    expect(screen.getByText(formatDateTime(evidence[0].createdAt))).toBeTruthy();
    expect(screen.getByText(formatDateTime(evidence[1].createdAt))).toBeTruthy();
    expect(
      screen.getByText(/Changes requested for "Sewing and finishing"/),
    ).toBeTruthy();
    expect(screen.getByText(/"The hem is unfinished\."/)).toBeTruthy();
    expect(screen.getAllByText(/Chiamaka Eze/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Change request 1 of 3/)).toBeTruthy();
  });

  it("shows the buyer review controls for a submitted milestone", async () => {
    if (!order) {
      throw new Error("Expected the seeded order.");
    }

    authMocks.getSession.mockResolvedValue(buyer);
    orderMocks.getOrder.mockResolvedValue(order);
    userMocks.getUsers.mockResolvedValue([seller, buyer]);

    renderDetail();

    expect(await screen.findByText("Ankara Two-Piece")).toBeTruthy();
    expect(screen.getByText("Buyer review")).toBeTruthy();
    expect(screen.getByLabelText(/Reason for changes/)).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Approve milestone" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: "Request changes" }).length,
    ).toBeGreaterThan(0);
  });

  it("shows ledger totals, per-milestone releases and the ledger table", async () => {
    paymentMocks.getOrderLedger.mockResolvedValue({
      orderId: "ord_1003",
      summary: {
        fundedKobo: 9_500_000,
        releasedKobo: 3_500_000,
        refundedKobo: 0,
        heldKobo: 6_000_000,
      },
      entries: [
        {
          id: "led_seed_1003_funding",
          paymentReference: "pay_seed_1003_funding",
          orderId: "ord_1003",
          milestoneId: null,
          type: "funded",
          amountKobo: 9_500_000,
          idempotencyKey: "funding:pay_seed_1003_funding",
          createdAt: "2026-10-12T09:00:00.000Z",
        },
        {
          id: "led_seed_1003_ms_1003_1",
          paymentReference: "pay_seed_1003_ms_1003_1",
          orderId: "ord_1003",
          milestoneId: "ms_1003_1",
          type: "released",
          amountKobo: 3_500_000,
          idempotencyKey: "release:ord_1003:ms_1003_1",
          createdAt: "2026-10-24T09:10:00.000Z",
        },
      ],
    });

    renderDetail();

    expect(await screen.findByText("Ankara Two-Piece")).toBeTruthy();
    expect(screen.getByText("Payment ledger")).toBeTruthy();
    expect(screen.getAllByText("₦60,000").length).toBeGreaterThan(0);
    expect(screen.getAllByText("₦35,000").length).toBeGreaterThan(0);
    expect(screen.getByText("Order balance")).toBeTruthy();
    expect(screen.getByText(/Released\s+₦35,000/)).toBeTruthy();
    expect(screen.getByText("Not released")).toBeTruthy();
  });

  it("enables mark delivered for the seller when all milestones are approved", async () => {
    if (!order?.agreement) {
      throw new Error("Expected the seeded order.");
    }

    orderMocks.getOrder.mockResolvedValue({
      ...order,
      status: "in_progress",
      agreement: {
        ...order.agreement,
        milestones: order.agreement.milestones.map((milestone) => ({
          ...milestone,
          status: "approved",
          approvedAt: "2026-11-06T12:00:00.000Z",
        })),
      },
    });

    renderDetail();

    expect(await screen.findByText("Ankara Two-Piece")).toBeTruthy();
    const button = screen.getByRole("button", { name: /Mark delivered/ });

    expect(button.hasAttribute("disabled")).toBe(false);
  });

  it("enables confirm delivery for the buyer when the order is awaiting delivery", async () => {
    if (!order?.agreement) {
      throw new Error("Expected the seeded order.");
    }

    authMocks.getSession.mockResolvedValue(buyer);
    orderMocks.getOrder.mockResolvedValue({
      ...order,
      status: "awaiting_delivery",
      agreement: {
        ...order.agreement,
        milestones: order.agreement.milestones.map((milestone) => ({
          ...milestone,
          status: "approved",
          approvedAt: "2026-11-06T12:00:00.000Z",
        })),
      },
    });
    userMocks.getUsers.mockResolvedValue([seller, buyer]);

    renderDetail();

    expect(await screen.findByText("Ankara Two-Piece")).toBeTruthy();
    const button = screen.getByRole("button", { name: /Confirm delivery/ });

    expect(button.hasAttribute("disabled")).toBe(false);
  });

  it("offers funding once, without a contradictory unavailable action", async () => {
    if (!order) {
      throw new Error("Expected the seeded order.");
    }

    authMocks.getSession.mockResolvedValue(buyer);
    orderMocks.getOrder.mockResolvedValue({
      ...order,
      status: "awaiting_funding",
    });

    renderDetail();

    const buttons = await screen.findAllByRole("button", {
      name: /Fund order/,
    });

    expect(buttons).toHaveLength(1);
    expect(buttons[0].hasAttribute("disabled")).toBe(false);
  });

  it("asks before cancelling an order", async () => {
    if (!order) {
      throw new Error("Expected the seeded order.");
    }

    // jsdom may not implement the modal dialog methods.
    const proto = HTMLDialogElement.prototype;
    proto.showModal = function showModal() {
      this.setAttribute("open", "");
    };
    proto.close = function close() {
      this.removeAttribute("open");
    };

    authMocks.getSession.mockResolvedValue(buyer);
    orderMocks.getOrder.mockResolvedValue({
      ...order,
      status: "awaiting_funding",
    });

    renderDetail();

    fireEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
    expect(screen.getByText("Cancel this order?")).toBeTruthy();
    expect(orderMocks.applyOrderAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Keep order" }));
    expect(screen.queryByText("Cancel this order?")).toBeNull();
    expect(orderMocks.applyOrderAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel order" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel order" }));
    await waitFor(() =>
      expect(orderMocks.applyOrderAction).toHaveBeenCalledWith(
        order.id,
        expect.objectContaining({ type: "cancel_order" }),
      ),
    );
  });

  it("links a buyer to the seller's public profile", async () => {
    authMocks.getSession.mockResolvedValue(buyer);

    renderDetail();

    expect(await screen.findByText("Ankara Two-Piece")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "View seller profile" }).getAttribute(
        "href",
      ),
    ).toBe("/sellers/biz_amara");
  });

  it("retries payments without reloading the order", async () => {
    paymentMocks.getPaymentsByOrderId
      .mockRejectedValueOnce(new ApiError(500, "Temporary failure."))
      .mockResolvedValueOnce([]);

    renderDetail();

    expect(
      await screen.findByText("Couldn't load payments, try again."),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => {
      expect(
        screen.queryByText("Couldn't load payments, try again."),
      ).toBeNull();
    });
    expect(orderMocks.getOrder).toHaveBeenCalledTimes(1);
  });
});
