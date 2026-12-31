// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DisputeCard } from "@/components/orders/DisputeCard";
import { OpenDisputeForm } from "@/components/orders/OpenDisputeForm";
import { OrderDisputeSection } from "@/components/orders/OrderDisputeSection";
import { DisputeDecisionForm } from "@/components/disputes/DisputeDecisionForm";
import { orders } from "@/data/orders";
import type { Dispute, Order, User } from "@/types";

const disputeApi = vi.hoisted(() => ({
  openDispute: vi.fn(),
  decideDispute: vi.fn(),
  submitDisputeEvidence: vi.fn(),
  withdrawDispute: vi.fn(),
}));

vi.mock("@/api/disputes", () => disputeApi);

const order = orders.find((item) => item.id === "ord_1003") as Order;

const buyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};

const seller: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@example.com",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
};

const reviewer: User = {
  id: "usr_reviewer_kemi",
  fullName: "Kemi Lawal",
  email: "kemi@example.com",
  role: "reviewer",
  businessId: null,
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
};

function makeDispute(overrides: Partial<Dispute> = {}): Dispute {
  return {
    id: "dis_test",
    orderId: order.id,
    milestoneId: null,
    raisedBy: buyer.id,
    assignedReviewerId: reviewer.id,
    reasonCategory: "work_not_delivered",
    description: "The work was not delivered before the deadline.",
    status: "under_review",
    responseDeadlineAt: "2026-11-13T12:00:00.000Z",
    heldAtOpeningKobo: 6_000_000,
    evidence: [],
    decision: null,
    outcome: null,
    version: 1,
    createdAt: "2026-11-06T12:00:00.000Z",
    updatedAt: "2026-11-06T12:00:00.000Z",
    resolvedAt: null,
    ...overrides,
  };
}

beforeEach(async () => {
  vi.clearAllMocks();

  // jsdom may not implement the modal dialog methods.
  const proto = HTMLDialogElement.prototype;
  proto.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  proto.close = function close() {
    this.removeAttribute("open");
  };
});

afterEach(async () => {
  cleanup();
});

describe("OpenDisputeForm", () => {
  it("requires a reason category with no default and gives an action, problem and fix", async () => {
    render(<OpenDisputeForm order={order} onOpened={vi.fn()} />);

    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(select.value).toBe("");

    fireEvent.click(screen.getByRole("button", { name: "Open dispute" }));

    expect(
      await screen.findByText(
        /Cannot open a dispute: no reason category is selected\. Choose the category/,
      ),
    ).toBeTruthy();
    expect(disputeApi.openDispute).not.toHaveBeenCalled();
  });

  it("requires a description and then opens the dispute", async () => {
    const onOpened = vi.fn();
    disputeApi.openDispute.mockResolvedValue({ dispute: makeDispute(), order });

    render(<OpenDisputeForm order={order} onOpened={onOpened} />);

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "work_not_delivered" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Open dispute" }));

    expect(
      await screen.findByText(/Cannot open a dispute: the description is empty\./),
    ).toBeTruthy();
    expect(disputeApi.openDispute).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/What went wrong\?/), {
      target: { value: "The work was not delivered." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Open dispute" }));

    await waitFor(() => {
      expect(disputeApi.openDispute).toHaveBeenCalledWith(order.id, {
        reasonCategory: "work_not_delivered",
        description: "The work was not delivered.",
      });
    });
    expect(onOpened).toHaveBeenCalledTimes(1);
  });
});

describe("DisputeDecisionForm", () => {
  it("shows the live released plus refunded sum and sends the split in kobo", async () => {
    const onDecided = vi.fn();
    disputeApi.decideDispute.mockResolvedValue({
      dispute: makeDispute({ status: "resolved_split" }),
      order,
    });

    render(
      <DisputeDecisionForm
        dispute={makeDispute()}
        order={order}
        heldKobo={6_000_000}
        onDecided={onDecided}
      />,
    );

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "split" },
    });
    fireEvent.change(screen.getByLabelText("Released to seller (₦)"), {
      target: { value: "40000" },
    });
    fireEvent.change(screen.getByLabelText("Refunded to buyer (₦)"), {
      target: { value: "20000" },
    });

    expect(
      screen.getByText("Adds up to the held amount"),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Explanation/), {
      target: { value: "Both sides share responsibility." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save final decision" }));

    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("₦40,000")).toBeTruthy();
    expect(dialog.getByText("₦20,000")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Go back" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(disputeApi.decideDispute).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Save final decision" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, save decision" }));

    await waitFor(() => {
      expect(disputeApi.decideDispute).toHaveBeenCalledWith("dis_test", {
        action: "split",
        amountKobo: 6_000_000,
        releaseKobo: 4_000_000,
        refundKobo: 2_000_000,
        explanation: "Both sides share responsibility.",
      });
    });
    expect(onDecided).toHaveBeenCalledTimes(1);
  });

  it("rejects a split that does not add up before sending it", async () => {
    render(
      <DisputeDecisionForm
        dispute={makeDispute()}
        order={order}
        heldKobo={6_000_000}
        onDecided={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "split" },
    });
    fireEvent.change(screen.getByLabelText("Released to seller (₦)"), {
      target: { value: "40000" },
    });
    fireEvent.change(screen.getByLabelText("Refunded to buyer (₦)"), {
      target: { value: "10000" },
    });
    fireEvent.change(screen.getByLabelText(/Explanation/), {
      target: { value: "This does not add up." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save final decision" }));

    expect(
      await screen.findByText(/Cannot decide the dispute: released plus refunded is/),
    ).toBeTruthy();
    expect(disputeApi.decideDispute).not.toHaveBeenCalled();
  });

  it("requires a decision action and an explanation", async () => {
    render(
      <DisputeDecisionForm
        dispute={makeDispute()}
        order={order}
        heldKobo={6_000_000}
        onDecided={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Save final decision" }));
    expect(
      await screen.findByText(/Cannot decide the dispute: no decision action is chosen\./),
    ).toBeTruthy();

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "refund" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save final decision" }));
    expect(
      await screen.findByText(/Cannot decide the dispute: the explanation is empty\./),
    ).toBeTruthy();
    expect(disputeApi.decideDispute).not.toHaveBeenCalled();
  });
});

describe("DisputeCard", () => {
  const dispute = makeDispute({
    evidence: [
      {
        id: "evi_seller",
        disputeId: "dis_test",
        orderId: order.id,
        milestoneId: null,
        submittedBy: seller.id,
        submittedByRole: "seller",
        description: "The seller's account.",
        url: null,
        isClaim: true,
        createdAt: "2026-11-07T10:00:00.000Z",
      },
      {
        id: "evi_buyer",
        disputeId: "dis_test",
        orderId: order.id,
        milestoneId: null,
        submittedBy: buyer.id,
        submittedByRole: "buyer",
        description: "The buyer's account.",
        url: null,
        isClaim: true,
        createdAt: "2026-11-08T10:00:00.000Z",
      },
    ],
  });

  it("shows both sides in time order with roles and the shared disclaimer", async () => {
    const { container } = render(
      <DisputeCard
        order={order}
        user={buyer}
        userNames={
          new Map([
            [buyer.id, buyer.fullName],
            [seller.id, seller.fullName],
          ])
        }
        dispute={dispute}
        onChanged={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        "Evidence is a claim by the person who submitted it, not proof.",
      ),
    ).toBeTruthy();

    const evidenceText = container.textContent ?? "";
    expect(evidenceText.indexOf("The seller's account.")).toBeLessThan(
      evidenceText.indexOf("The buyer's account."),
    );
    expect(screen.getByText("Seller")).toBeTruthy();
    expect(screen.getByText("Buyer")).toBeTruthy();
  });

  it("shows the reviewer decision and explanation once resolved", async () => {
    render(
      <DisputeCard
        order={order}
        user={reviewer}
        userNames={new Map([[reviewer.id, reviewer.fullName]])}
        dispute={makeDispute({
          status: "resolved_buyer",
          outcome: "buyer_upheld",
          decision: {
            outcome: "buyer_upheld",
            amountKobo: 6_000_000,
            releaseKobo: 0,
            refundKobo: 6_000_000,
            explanation: "The seller did not deliver the agreed work.",
            reviewerId: reviewer.id,
            decidedAt: "2026-11-09T12:00:00.000Z",
            idempotencyKey: "dispute:dis_test:refund",
          },
        })}
        onChanged={vi.fn()}
      />,
    );

    expect(
      screen.getByText(/Reviewer decision: Buyer upheld/),
    ).toBeTruthy();
    expect(
      screen.getByText("The seller did not deliver the agreed work."),
    ).toBeTruthy();
    expect(screen.queryByText("Add your evidence")).toBeNull();
    expect(screen.queryByRole("button", { name: "Withdraw dispute" })).toBeNull();
  });

  it("does not let a reviewer add evidence", async () => {
    render(
      <DisputeCard
        order={order}
        user={reviewer}
        userNames={new Map()}
        dispute={makeDispute()}
        onChanged={vi.fn()}
      />,
    );

    expect(screen.queryByText("Add your evidence")).toBeNull();
  });

  it("shows add evidence and the withdraw button to the opener while open", async () => {
    render(
      <DisputeCard
        order={order}
        user={buyer}
        userNames={new Map([[buyer.id, buyer.fullName]])}
        dispute={makeDispute({ status: "open" })}
        onChanged={vi.fn()}
      />,
    );

    expect(screen.getByText("Add your evidence")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Withdraw dispute" }),
    ).toBeTruthy();
  });
});

describe("OrderDisputeSection", () => {
  it("shows the frozen-money banner and both-side evidence on a disputed order", async () => {
    render(
      <OrderDisputeSection
        order={{ ...order, status: "disputed" }}
        user={buyer}
        userNames={
          new Map([
            [buyer.id, buyer.fullName],
            [seller.id, seller.fullName],
          ])
        }
        disputes={[makeDispute()]}
        disputesError={null}
        onChanged={vi.fn()}
      />,
    );

    expect(
      screen.getByText("This order is disputed and the money is frozen."),
    ).toBeTruthy();
    expect(
      screen.getByText(/The simulated held funds stay frozen/),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Evidence is a claim by the person who submitted it, not proof.",
      ),
    ).toBeTruthy();
  });

  it("offers the open form to a party when a dispute can be opened", async () => {
    render(
      <OrderDisputeSection
        order={{ ...order, status: "in_progress" }}
        user={buyer}
        userNames={new Map()}
        disputes={[]}
        disputesError={null}
        onChanged={vi.fn()}
      />,
    );

    expect(screen.getByText("Open a dispute")).toBeTruthy();
  });

  it("does not offer the open form when a dispute is already open", async () => {
    render(
      <OrderDisputeSection
        order={{ ...order, status: "disputed" }}
        user={buyer}
        userNames={new Map()}
        disputes={[makeDispute({ status: "open" })]}
        disputesError={null}
        onChanged={vi.fn()}
      />,
    );

    expect(screen.queryByText("Open a dispute")).toBeNull();
  });
});
