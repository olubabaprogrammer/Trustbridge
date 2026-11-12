import { getDemoUser } from "@/lib/demoSession";
import { getDisputesForUser } from "@/server/disputes";

export async function GET() {
  const user = await getDemoUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  const disputes = await getDisputesForUser(user);

  return Response.json(disputes, { status: 200 });
}
