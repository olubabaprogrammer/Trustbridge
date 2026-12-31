// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import InquiryDetailPage from "@/app/inquiries/[id]/page";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  fetchInquiry: vi.fn(),
  sendInquiryMessage: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("@/api/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/auth")>()),
  getSession: mocks.getSession,
}));
vi.mock("@/api/inquiries", () => ({
  fetchInquiry: mocks.fetchInquiry,
  sendInquiryMessage: mocks.sendInquiryMessage,
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "inq_1" }),
  useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const now = "2026-11-06T12:00:00.000Z";

function renderPage() {
  return render(
    <CurrentUserProvider>
      <InquiryDetailPage />
    </CurrentUserProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSession.mockResolvedValue({
    id: "buyer_1",
    fullName: "Chiamaka Eze",
    email: "c@example.com",
    role: "buyer",
    businessId: null,
    realm: "demo",
    createdAt: now,
  });
  mocks.fetchInquiry.mockResolvedValue({
    id: "inq_1",
    buyerId: "buyer_1",
    itemTitle: "Agbada",
    description: "Navy, embroidered.",
    status: "open",
    createdAt: now,
    business: { name: "Amara Threads" },
    messages: [
      { id: "m1", inquiryId: "inq_1", senderId: "seller_1", message: "Hello there", createdAt: now },
    ],
  });
});

afterEach(() => {
  cleanup();
});

describe("inquiry conversation", () => {
  it("keeps the conversation and the draft when sending fails", async () => {
    mocks.sendInquiryMessage.mockRejectedValue(new TypeError("Failed to fetch"));
    renderPage();

    const box = (await screen.findByLabelText(
      "Message to Amara Threads",
    )) as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "Can you start Monday?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByText("Your message was not sent. Try again."),
    ).toBeTruthy();
    expect(screen.getByText("Hello there")).toBeTruthy();
    expect(box.value).toBe("Can you start Monday?");
  });

  it("sends logged-out visitors to login", async () => {
    mocks.getSession.mockResolvedValue(null);
    renderPage();

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login"));
    expect(mocks.fetchInquiry).not.toHaveBeenCalled();
  });
});
