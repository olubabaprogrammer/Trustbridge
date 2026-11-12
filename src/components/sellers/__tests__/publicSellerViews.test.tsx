// @vitest-environment jsdom
import {
  cleanup,
  render,
  screen,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/client";
import { AppHeader } from "@/components/layout/AppHeader";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";
import { SellerDirectoryView } from "@/components/sellers/SellerDirectoryView";
import { SellerProfileView } from "@/components/sellers/SellerProfileView";
import type { PublicSellerProfile } from "@/types/sellers";

const api = vi.hoisted(() => ({
  getSellers: vi.fn(),
  getSellerProfile: vi.fn(),
}));

vi.mock("@/api/sellers", () => api);

vi.mock("next/navigation", () => ({
  usePathname: () => "/sellers/biz_amara",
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

function profile({
  businessId = "biz_amara",
  businessName = "Amara Threads",
  completedCount = 4,
  smallSampleMessage = null as string | null,
}: {
  businessId?: string;
  businessName?: string;
  completedCount?: number;
  smallSampleMessage?: string | null;
} = {}): PublicSellerProfile {
  return {
    businessId,
    realm: "demo",
    businessName,
    category: "fashion",
    location: "Lagos, Nigeria",
    memberSince: "2025-11-03",
    memberSinceLabel: "Member since November 2025",
    verification: {
      simulated: true,
      checks: [
        {
          name: "identity",
          status: "demo_verified",
          checkedAt: "2026-05-06T10:00:00.000Z",
          explanation:
            "Demo check only. A real identity check would compare a government ID and a selfie.",
        },
      ],
    },
    statistics: {
      sampleSize: completedCount,
      period: {
        startDate: "2025-11-06",
        endDate: "2026-11-06",
      },
      completedCount,
      onTimeCount: Math.min(completedCount, 1),
      lateCount: Math.max(completedCount - 1, 0),
      resolvedBuyerUpheld: 0,
      resolvedSellerUpheld: 0,
      resolvedSplit: 0,
      largestOrderBand:
        completedCount > 0 ? "₦50k–₦99,999" : null,
      allTimeCompleted: {
        count: completedCount,
        label: `All time: ${completedCount} completed orders since joining`,
      },
      smallSample: completedCount < 3,
      smallSampleMessage,
      summaries: {
        onTime: "On-time delivery summary",
        completedOrders: `${completedCount} completed orders in the last 12 months`,
        disputes:
          "0 disputes resolved in the last 12 months: 0 for the buyer, 0 for the seller, 0 split. (0 completed orders in the same period)",
      },
    },
    explanations: {
      calculations: "Completed means the buyer confirmed delivery.",
      verification: "All checks are simulated demo checks.",
      limits: "These figures do not prove future delivery.",
    },
  };
}

function renderPublic(children: ReactNode) {
  return render(
    <CurrentUserProvider timeoutMs={60_000}>
      <AppHeader />
      {children}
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

describe("public seller pages", () => {
  it("renders the profile while the session request never resolves", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    api.getSellerProfile.mockResolvedValue(profile());

    renderPublic(<SellerProfileView businessId="biz_amara" />);

    expect(await screen.findByText("Amara Threads")).toBeTruthy();
    expect(screen.getByText("Checking session…")).toBeTruthy();
    expect(screen.queryByText("Loading seller profile…")).toBeNull();
  });

  it("renders the profile when the session request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    );
    api.getSellerProfile.mockResolvedValue(profile());

    renderPublic(<SellerProfileView businessId="biz_amara" />);

    expect(await screen.findByText("Amara Threads")).toBeTruthy();
    expect(
      await screen.findByText("Could not check your session."),
    ).toBeTruthy();
  });

  it("labels verification as simulated and shows the limits explanation", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    api.getSellerProfile.mockResolvedValue(profile());

    renderPublic(<SellerProfileView businessId="biz_amara" />);

    expect(
      await screen.findByText(
        "Simulated demo checks, not a real identity or business verification.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Demo verified")).toBeTruthy();
    expect(screen.getByText("What they do not prove")).toBeTruthy();
    expect(
      screen.getByText("These figures do not prove future delivery."),
    ).toBeTruthy();
  });

  it("shows the standard not-found message for an unknown business", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    api.getSellerProfile.mockRejectedValue(
      new ApiError(404, "Business not found."),
    );

    renderPublic(<SellerProfileView businessId="biz_missing" />);

    expect(
      await screen.findByText(
        "Business not found. Check the business id and try again.",
      ),
    ).toBeTruthy();
  });

  it("shows member since as account age, not performance", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    api.getSellerProfile.mockResolvedValue(profile());

    renderPublic(<SellerProfileView businessId="biz_amara" />);

    expect(
      await screen.findByText("Member since November 2025"),
    ).toBeTruthy();
    expect(
      screen.getByText("Account age, not a performance measure."),
    ).toBeTruthy();
  });

  it.each([
    ["biz_zero", "New seller, no completed orders yet", 0],
    ["biz_one", "New seller, 1 completed order so far", 1],
    ["biz_two", "New seller, 2 completed orders so far", 2],
  ])(
    "renders the exact small-sample sentence for %s",
    async (businessId, sentence, count) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => new Promise<Response>(() => {})),
      );
      api.getSellerProfile.mockResolvedValue(
        profile({
          businessId,
          businessName: "New Seller",
          completedCount: count,
          smallSampleMessage: sentence,
        }),
      );

      renderPublic(<SellerProfileView businessId={businessId} />);

      expect(await screen.findByText(sentence)).toBeTruthy();
    },
  );

  it("renders the public directory without a session", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    api.getSellers.mockResolvedValue([
      profile(),
      profile({ businessId: "biz_tunde", businessName: "Tunde Studio" }),
      profile({ businessId: "biz_ngozi", businessName: "Ngozi Atelier" }),
    ]);

    renderPublic(<SellerDirectoryView />);

    expect(await screen.findByText("Amara Threads")).toBeTruthy();
    expect(screen.getByText("Tunde Studio")).toBeTruthy();
    expect(screen.getByText("Ngozi Atelier")).toBeTruthy();
  });
});
