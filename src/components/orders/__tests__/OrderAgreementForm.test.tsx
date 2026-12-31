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
import type { ReactNode } from "react";
import {
  makeAgreement,
  makeMilestone,
  makeOrder,
} from "@/domain/__tests__/fixtures";
import type { User } from "@/types";

const orderApi = vi.hoisted(() => ({
  createOrder: vi.fn(),
  updateOrder: vi.fn(),
}));

vi.mock("@/api/orders", () => orderApi);

const userApi = vi.hoisted(() => ({ getDemoUsers: vi.fn() }));

vi.mock("@/api/users", () => userApi);

const router = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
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

import { OrderAgreementForm } from "@/components/orders/OrderAgreementForm";

const buyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};

const editOrder = makeOrder({
  id: "ord_edit",
  reference: "TB-TEST-EDIT",
  title: "Wedding suit",
  description: "Navy two-piece suit.",
  quantity: 1,
  totalAmountKobo: 100_000,
  buyerId: buyer.id,
  status: "draft",
  agreement: makeAgreement({
    deliveryDeadline: "2027-12-31T23:59:59.999Z",
    acceptanceCriteria: "The suit fits and matches the approved sample.",
    cancellationTerms: "Cancel before simulated funding.",
    refundTerms: "Unapproved milestones are refunded.",
    milestones: [
      makeMilestone({
        id: "ms_edit_1",
        title: "Design",
        amountKobo: 100_000,
        dueDate: "2027-12-01T23:59:59.999Z",
      }),
    ],
  }),
});

beforeEach(async () => {
  vi.clearAllMocks();
  userApi.getDemoUsers.mockResolvedValue([buyer]);
  orderApi.createOrder.mockResolvedValue(editOrder);
  orderApi.updateOrder.mockResolvedValue(editOrder);
});

afterEach(async () => {
  cleanup();
});

describe("OrderAgreementForm messaging", () => {
  it("shows a plural summary with links, keeps typed values and keeps hints visible", async () => {
    render(<OrderAgreementForm mode="create" />);

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Keep this title" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create draft" }));

    expect(
      await screen.findByText("Fix 10 fields before saving."),
    ).toBeTruthy();

    const buyerLink = screen.getByRole("link", {
      name: "Buyer is required. Choose one of the demo buyers from the list.",
    });
    expect(buyerLink.getAttribute("href")).toBe("#buyerId");

    const dueDateLink = screen.getByRole("link", {
      name: /Milestone 1 needs a due date\./,
    });
    expect(dueDateLink.getAttribute("href")).toBe("#milestone-0-dueDate");

    expect((screen.getByLabelText(/Title/) as HTMLInputElement).value).toBe(
      "Keep this title",
    );

    const totalPrice = screen.getByLabelText(/Total price/);
    expect(totalPrice.getAttribute("aria-invalid")).toBe("true");
    expect(totalPrice.getAttribute("aria-describedby")).toContain(
      "totalPrice-hint",
    );
    expect(totalPrice.getAttribute("aria-describedby")).toContain(
      "totalPrice-error",
    );
    expect(
      document.getElementById("totalPrice-hint")?.textContent,
    ).toContain("Naira only");
    expect(
      document.getElementById("totalPrice-error")?.textContent,
    ).toContain(
      "Total price is required. Enter the full order amount in ₦.",
    );

    expect(
      document.getElementById("deliveryDeadline-hint")?.textContent,
    ).toContain("Must be today or later");
  });

  it("uses the singular form when only one field is wrong", async () => {
    render(<OrderAgreementForm mode="edit" order={editOrder} />);

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("Fix 1 field before saving."),
    ).toBeTruthy();
    expect(document.getElementById("title-error")?.textContent).toContain(
      "Order title is required. Enter a short name for the order.",
    );
    expect(orderApi.updateOrder).not.toHaveBeenCalled();
  });

  it("shows server field errors next to the field and in the summary", async () => {
    orderApi.updateOrder.mockRejectedValue(
      new ApiError(400, "Fix 1 field before saving.", {
        fieldErrors: {
          title: {
            code: "REQUIRED",
            message: "The server rejected this title. Enter another name.",
          },
        },
      }),
    );

    render(<OrderAgreementForm mode="edit" order={editOrder} />);

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("Fix 1 field before saving."),
    ).toBeTruthy();
    expect(document.getElementById("title-error")?.textContent).toContain(
      "The server rejected this title. Enter another name.",
    );
    expect(
      screen.getByLabelText(/Title/).getAttribute("aria-invalid"),
    ).toBe("true");
  });

  it("updates the running milestone total and warns while it does not match", async () => {
    render(<OrderAgreementForm mode="create" />);

    fireEvent.change(screen.getByLabelText(/Total price/), {
      target: { value: "300000" },
    });
    fireEvent.change(screen.getByLabelText(/Amount/), {
      target: { value: "250000" },
    });

    const warning = await screen.findByRole("status");
    expect(warning.textContent).toContain(
      "Milestones total ₦250,000 of ₦300,000.",
    );
    expect(warning.className).toContain("text-warning-700");

    fireEvent.change(screen.getByLabelText(/Amount/), {
      target: { value: "300000" },
    });

    await waitFor(() => {
      expect(screen.getByRole("status").className).toContain("text-ink-600");
    });
  });
});
