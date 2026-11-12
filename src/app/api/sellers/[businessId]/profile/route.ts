import { buildSellerPublicProfile } from "@/server/sellerPublicProfile";
import { demoStore } from "@/server/store";

type SellerProfileRouteContext = {
  params: Promise<{ businessId: string }>;
};

export async function GET(
  _request: Request,
  context: SellerProfileRouteContext,
) {
  const { businessId } = await context.params;
  const now = new Date().toISOString();
  const profile = await buildSellerPublicProfile(demoStore, businessId, now);

  if (!profile) {
    return Response.json(
      {
        error:
          "Business not found. Check the business id and try again.",
        code: "BUSINESS_NOT_FOUND",
      },
      { status: 404 },
    );
  }

  return Response.json(profile);
}
