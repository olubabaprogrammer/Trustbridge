import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  DEMO_RESET_COOLDOWN_MS,
  resetDemoCooldownForTests,
  resetDemoRealmWithCooldown,
} from "@/server/auth/demoReset";
import {
  createSessionForUser,
  resolveSessionToken,
} from "@/server/auth/sessions";
import {
  createTempPrisma,
  removeTempPrisma,
  type TempPrisma,
} from "@/server/repository/__tests__/prismaTestUtils";
import type { Order, User } from "@/types";

const NOW_MS = Date.parse("2026-11-12T12:00:00.000Z");
const NOW = new Date(NOW_MS).toISOString();

let temp: TempPrisma;

beforeAll(async () => {
  temp = await createTempPrisma("2026-11-06T12:00:00.000Z");
});

beforeEach(() => {
  resetDemoCooldownForTests();
});

afterAll(async () => {
  await temp?.repository.close();
  if (temp) {
    removeTempPrisma(temp);
  }
});

function realOrder(): Order {
  return {
    id: "ord_real_reset",
    reference: "TB-REAL-RESET",
    buyerId: "usr_real_reset_buyer",
    sellerId: "usr_real_reset_seller",
    businessId: "biz_real_reset",
    title: "Real reset order",
    description: "Must survive reset.",
    quantity: 1,
    totalAmountKobo: 100_000,
    currency: "NGN",
    status: "draft",
    version: 1,
    realm: "real",
    createdAt: NOW,
    updatedAt: NOW,
    agreement: null,
  };
}

async function seedRealData(): Promise<void> {
  const buyer: User = {
    id: "usr_real_reset_buyer",
    fullName: "Real Reset Buyer",
    email: "reset-buyer@real.example",
    role: "buyer",
    businessId: null,
    realm: "real",
    createdAt: NOW,
  };
  const seller: User = {
    id: "usr_real_reset_seller",
    fullName: "Real Reset Seller",
    email: "reset-seller@real.example",
    role: "seller",
    businessId: null,
    realm: "real",
    createdAt: NOW,
  };

  await temp.repository.createUser(buyer, null);
  await temp.repository.createUser(seller, null);
  await temp.repository.createBusiness({
    id: "biz_real_reset",
    ownerId: seller.id,
    name: "Real Reset Studio",
    category: "fashion",
    description: "Real data.",
    location: "Lagos, Nigeria",
    realm: "real",
  });
  await temp.repository.setUserBusinessId(seller.id, "biz_real_reset");
  await temp.repository.createOrder(realOrder());
}

describe("demo reset", () => {
  it("keeps real data and demo sessions while restoring demo data", async () => {
    await seedRealData();
    const demoUser = (await temp.repository.getUsers()).find(
      (user) => user.id === "usr_buyer_chiamaka",
    )!;
    const { token } = await createSessionForUser(
      temp.repository,
      demoUser,
      NOW_MS,
    );

    await temp.repository.createOrder({
      id: "ord_demo_temp",
      reference: "TB-DEMO-TEMP",
      buyerId: "usr_buyer_chiamaka",
      sellerId: "usr_seller_amara",
      businessId: "biz_amara",
      title: "Temporary demo order",
      description: "Should be removed.",
      quantity: 1,
      totalAmountKobo: 100_000,
      currency: "NGN",
      status: "draft",
      version: 1,
      realm: "demo",
      createdAt: NOW,
      updatedAt: NOW,
      agreement: null,
    });

    const result = await resetDemoRealmWithCooldown(temp.repository, NOW_MS);

    expect(result.ok).toBe(true);
    expect(await temp.repository.getOrder("ord_demo_temp")).toBeNull();
    expect(await temp.repository.getOrder("ord_1001")).toBeTruthy();
    expect(await temp.repository.getOrder("ord_real_reset")).toBeTruthy();
    expect(
      await temp.repository.getUserByEmail("reset-buyer@real.example", "real"),
    ).toBeTruthy();
    expect(await resolveSessionToken(temp.repository, token, NOW_MS)).toEqual(
      demoUser,
    );
  });

  it("enforces the ten-minute global cooldown", async () => {
    const first = await resetDemoRealmWithCooldown(temp.repository, NOW_MS);
    const second = await resetDemoRealmWithCooldown(
      temp.repository,
      NOW_MS + 1_000,
    );

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);

    if (!second.ok) {
      expect(second.retryAfterSeconds).toBeGreaterThan(
        (DEMO_RESET_COOLDOWN_MS - 2_000) / 1000,
      );
    }

    expect(
      (await resetDemoRealmWithCooldown(
        temp.repository,
        NOW_MS + DEMO_RESET_COOLDOWN_MS,
      )).ok,
    ).toBe(true);
  });
});
