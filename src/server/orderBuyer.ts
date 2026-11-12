import { normalizeEmail } from "@/server/auth/accounts";
import type { RepositoryClient } from "@/server/repository/types";
import type { User } from "@/types";

export type BuyerResolution =
  | { ok: true; buyerId: string }
  | { ok: false; message: string };

export async function resolveBuyerForOrder(
  body: unknown,
  seller: User,
  store: RepositoryClient,
): Promise<BuyerResolution> {
  if (seller.realm === "demo") {
    const buyerId =
      typeof body === "object" && body !== null && "buyerId" in body
        ? (body as { buyerId?: unknown }).buyerId
        : undefined;

    return typeof buyerId === "string"
      ? { ok: true, buyerId }
      : { ok: false, message: "Choose one of the demo buyers." };
  }

  const email =
    typeof body === "object" && body !== null && "buyerEmail" in body
      ? (body as { buyerEmail?: unknown }).buyerEmail
      : undefined;

  if (typeof email !== "string" || email.trim().length === 0) {
    return {
      ok: false,
      message: "Buyer email is required. Enter the real buyer's email.",
    };
  }

  const buyer = await store.getUserByEmail(normalizeEmail(email), "real");

  if (!buyer || buyer.role !== "buyer") {
    return {
      ok: false,
      message:
        "No real buyer uses that email. Ask them to create an account first, or check the address.",
    };
  }

  return { ok: true, buyerId: buyer.id };
}
