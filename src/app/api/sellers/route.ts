import { getSessionUser } from "@/lib/session";
import { buildSellerDirectory } from "@/server/sellerPublicProfile";
import { demoStore } from "@/server/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionUser = await getSessionUser();

  const realmParam = searchParams.get("realm");
  const realm = realmParam ? realmParam : (sessionUser?.realm ?? null);

  const now = new Date().toISOString();
  let sellers = await buildSellerDirectory(demoStore, now);

  if (realm && (realm === "real" || realm === "demo")) {
    sellers = sellers.filter((s) => s.realm === realm);
  }

  return Response.json({
    sellers,
  });
}
