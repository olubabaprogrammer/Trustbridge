// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrdersPage from "@/app/orders/page";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";
import type { User } from "@/types";

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  demoLogout: vi.fn(),
}));
const orderMocks = vi.hoisted(() => ({ getOrders: vi.fn() }));
const userMocks = vi.hoisted(() => ({ getUsers: vi.fn() }));

vi.mock("@/api/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/auth")>();
  return {
    ...actual,
    getSession: authMocks.getSession,
    demoLogout: authMocks.demoLogout,
  };
});
vi.mock("@/api/orders", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/orders")>();
  return { ...actual, getOrders: orderMocks.getOrders };
});
vi.mock("@/api/users", () => ({ getUsers: userMocks.getUsers }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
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

const seller: User = {
  id: "usr_seller_amara",
  fullName: "Amara Okafor",
  email: "amara@amarathreads.example",
  role: "seller",
  businessId: "biz_amara",
  realm: "demo",
  createdAt: "2025-11-03T08:30:00.000Z",
};

beforeEach(async () => {
  vi.clearAllMocks();
  authMocks.getSession.mockResolvedValue(seller);
  authMocks.demoLogout.mockResolvedValue(undefined);
  orderMocks.getOrders.mockResolvedValue([]);
  userMocks.getUsers.mockResolvedValue([seller]);
});

afterEach(async () => {
  cleanup();
});

describe("seller dashboard links", () => {
  it("links the seller to their track record and public profile", async () => {
    render(
      <CurrentUserProvider>
        <OrdersPage />
      </CurrentUserProvider>,
    );

    expect(await screen.findByText("My orders")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "My track record" }).getAttribute(
        "href",
      ),
    ).toBe("/seller/track-record");
    expect(
      screen.getByRole("link", { name: "Public profile" }).getAttribute(
        "href",
      ),
    ).toBe("/sellers/biz_amara");
  });
});
