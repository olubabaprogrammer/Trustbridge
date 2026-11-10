import { buildSellerDirectory } from "@/server/sellerPublicProfile";
import { demoStore } from "@/server/store";

export async function GET() {
  const now = new Date().toISOString();

  return Response.json({
    sellers: buildSellerDirectory(demoStore, now),
  });
}
