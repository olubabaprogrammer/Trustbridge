import { getSessionUser } from "@/lib/session";
import { getVisibleUsers } from "@/server/userAccess";

export async function GET() {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      { error: "Log in to continue.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  return Response.json(await getVisibleUsers(user));
}
