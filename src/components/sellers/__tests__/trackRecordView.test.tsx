// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TrackRecordView } from "@/components/sellers/TrackRecordView";
import type { SellerTrackRecord } from "@/types/sellers";

const api = vi.hoisted(() => ({
  getSellerTrackRecord: vi.fn(),
}));

vi.mock("@/api/sellers", () => api);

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

const record: SellerTrackRecord = {
  seller: {
    sellerId: "usr_seller_amara",
    businessId: "biz_amara",
    sellerName: "Amara Okafor",
  },
  generatedAt: "2026-11-06T12:00:00.000Z",
  window: {
    startDate: "2025-11-06",
    endDate: "2026-11-06",
  },
  events: [
    {
      id: "trust_order_ord_1003_completed",
      kind: "completed",
      orderReference: "TB-2026-1003",
      orderTitle: "Ankara Two-Piece",
      orderValueKobo: 9_500_000,
      occurredAt: "2026-11-04T18:25:00.000Z",
      recordedAt: "2026-11-04T18:25:00.000Z",
      countedInPublicStats: true,
      countsToward: ["completed", "on_time"],
      reason: "Counted as a completed order in the 12-month window and on time.",
      timing: "on_time",
      deadlineDate: "2026-11-10",
      deliveredDate: "2026-11-04",
      completedDate: "2026-11-04",
    },
  ],
};

beforeEach(async () => {
  vi.clearAllMocks();
  api.getSellerTrackRecord.mockResolvedValue(record);
});

afterEach(async () => {
  cleanup();
});

describe("private track record view", () => {
  it("shows the order, amount and why the event counted", async () => {
    render(<TrackRecordView />);

    expect(await screen.findByText("TB-2026-1003")).toBeTruthy();
    expect(screen.getByText("Ankara Two-Piece")).toBeTruthy();
    expect(screen.getByText("₦95,000")).toBeTruthy();
    expect(screen.getByText("Counted publicly")).toBeTruthy();
    expect(
      screen.getByText(
        "Counted as a completed order in the 12-month window and on time.",
      ),
    ).toBeTruthy();
  });

  it("asks for the given seller when a reviewer opens it", async () => {
    render(<TrackRecordView sellerId="usr_seller_amara" reviewer />);

    expect(await screen.findByText("Seller track record")).toBeTruthy();
    expect(api.getSellerTrackRecord).toHaveBeenCalledWith(
      "usr_seller_amara",
    );
  });
});
