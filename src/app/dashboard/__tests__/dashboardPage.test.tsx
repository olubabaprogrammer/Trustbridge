// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/dashboard/page";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";
import type { User } from "@/types";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getOrders: vi.fn(),
  fetchInquiries: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("@/api/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/auth")>()),
  getSession: mocks.getSession,
}));
vi.mock("@/api/orders", () => ({ getOrders: mocks.getOrders }));
vi.mock("@/api/inquiries", () => ({ fetchInquiries: mocks.fetchInquiries }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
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

const buyer: User = {
  id: "usr_buyer_chiamaka",
  fullName: "Chiamaka Eze",
  email: "chiamaka.eze@example.com",
  role: "buyer",
  businessId: null,
  realm: "demo",
  createdAt: "2026-01-14T14:20:00.000Z",
};

function renderDashboard() {
  return render(
    <CurrentUserProvider>
      <DashboardPage />
    </CurrentUserProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSession.mockResolvedValue(buyer);
  mocks.getOrders.mockResolvedValue([]);
  mocks.fetchInquiries.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
});

describe("dashboard", () => {
  it("sends logged-out visitors to login instead of a blank page", async () => {
    mocks.getSession.mockResolvedValue(null);
    renderDashboard();

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login"));
    expect(mocks.getOrders).not.toHaveBeenCalled();
  });

  it("shows a retry when the session check fails", async () => {
    mocks.getSession.mockRejectedValue(new TypeError("Failed to fetch"));
    renderDashboard();

    expect(
      await screen.findByText("Could not check your session."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("does not present a failed orders request as an empty account", async () => {
    mocks.getOrders.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    renderDashboard();

    expect(await screen.findByText("Your orders could not load.")).toBeTruthy();
    expect(await screen.findByText("No inquiries yet")).toBeTruthy();
    expect(screen.queryByText("No orders yet")).toBeNull();
    expect(screen.getAllByText("—")).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "Reload orders" }));

    expect(await screen.findByText("No orders yet")).toBeTruthy();
    expect(screen.queryByText("Your orders could not load.")).toBeNull();
  });
});
