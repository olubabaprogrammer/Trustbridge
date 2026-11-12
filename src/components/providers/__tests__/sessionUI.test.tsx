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
import { RoleGuard } from "@/components/auth/RoleGuard";
import { AppHeader } from "@/components/layout/AppHeader";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";

const { replace, push } = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ replace, push }),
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

function jsonResponse(body: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => body,
  } as Response;
}

function renderHeader(timeoutMs?: number) {
  return render(
    <CurrentUserProvider timeoutMs={timeoutMs}>
      <AppHeader />
    </CurrentUserProvider>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("session loading state", () => {
  it("stops loading and shows Try again when the session request fails", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);

    renderHeader();

    expect(await screen.findByText("Could not check your session.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.queryByText("Checking session…")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it("stops loading and shows Try again when the session request times out", async () => {
    const fetchMock = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("The operation was aborted.", "AbortError"));
          });
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderHeader(20);

    expect(await screen.findByText("Could not check your session.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.queryByText("Checking session…")).toBeNull();
  });
});

describe("RoleGuard", () => {
  it("sends logged-out users to the demo login page", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ user: null })));

    render(
      <CurrentUserProvider>
        <RoleGuard allowedRoles={["buyer"]}>
          <p>Private orders</p>
        </RoleGuard>
      </CurrentUserProvider>,
    );

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/demo-login");
    });
  });

  it("shows Try again instead of redirecting when the session check fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    );

    render(
      <CurrentUserProvider>
        <RoleGuard allowedRoles={["buyer"]}>
          <p>Private orders</p>
        </RoleGuard>
      </CurrentUserProvider>,
    );

    expect(
      await screen.findByText("Could not check your demo session."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });
});
