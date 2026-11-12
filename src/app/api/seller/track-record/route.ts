import { getSessionUser } from "@/lib/session";
import { buildSellerTrackRecord } from "@/server/sellerTrackRecord";
import { demoStore } from "@/server/store";

export async function GET(request: Request) {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      {
        error:
          "You are not signed in. Choose a demo account and try again.",
        code: "UNAUTHENTICATED",
      },
      { status: 401 },
    );
  }

  if (user.role === "buyer") {
    return Response.json(
      {
        error:
          "Only sellers and reviewers can view a seller track record. Switch to a seller or reviewer demo account.",
        code: "FORBIDDEN",
      },
      { status: 403 },
    );
  }

  const requestedSellerId = new URL(request.url).searchParams.get(
    "sellerId",
  );

  if (requestedSellerId) {
    const requested = await demoStore.getUser(requestedSellerId);

    if (!requested || requested.realm !== user.realm) {
      return Response.json(
        {
          error: "Seller not found. Check the seller id and try again.",
          code: "SELLER_NOT_FOUND",
        },
        { status: 404 },
      );
    }
  }

  if (user.role === "seller" && requestedSellerId !== null) {
    if (requestedSellerId !== user.id) {
      return Response.json(
        {
          error:
            "You can only view your own track record. Remove the sellerId parameter or use your own seller account.",
          code: "FORBIDDEN",
        },
        { status: 403 },
      );
    }
  }

  if (user.role === "reviewer" && !requestedSellerId) {
    return Response.json(
      {
        error:
          "Choose a seller to view. Add ?sellerId=usr_... to the request.",
        code: "SELLER_ID_REQUIRED",
      },
      { status: 400 },
    );
  }

  const sellerId = user.role === "seller" ? user.id : requestedSellerId;

  if (!sellerId) {
    return Response.json(
      {
        error:
          "Choose a seller to view. Add ?sellerId=usr_... to the request.",
        code: "SELLER_ID_REQUIRED",
      },
      { status: 400 },
    );
  }

  const seller = await demoStore.getUser(sellerId);

  if (!seller || seller.role !== "seller" || seller.realm !== user.realm) {
    return Response.json(
      {
        error: "Seller not found. Check the seller id and try again.",
        code: "SELLER_NOT_FOUND",
      },
      { status: 404 },
    );
  }

  const now = new Date().toISOString();
  const trackRecord = await buildSellerTrackRecord(demoStore, sellerId, now);

  if (!trackRecord) {
    return Response.json(
      {
        error: "Seller not found. Check the seller id and try again.",
        code: "SELLER_NOT_FOUND",
      },
      { status: 404 },
    );
  }

  return Response.json(trackRecord);
}
