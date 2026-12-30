// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";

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

// jsdom has neither API. Reduced motion skips the intro animation.
beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("home page", () => {
  it("links to the public sellers and orders pages", async () => {
    render(<HomePage />);

    expect(
      screen.getByRole("link", { name: "View seller directory" }).getAttribute(
        "href",
      ),
    ).toBe("/sellers");
    expect(
      screen.getByRole("link", { name: "Open the orders workspace" }).getAttribute(
        "href",
      ),
    ).toBe("/orders");
  });

  it("does not show stale foundation or coming-in-Block text", async () => {
    render(<HomePage />);

    const text = document.body.textContent ?? "";

    expect(text).not.toContain("first block");
    expect(text).not.toContain("next blocks");
    expect(text).not.toContain("Coming in Block");
  });
});
