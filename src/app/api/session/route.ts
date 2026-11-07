import { getDemoUser } from "@/lib/demoSession";

// MOVE TO BACKEND (replace with real auth in Block 10): returns the demo user
// from an unsigned cookie. A real endpoint would validate a signed session.
export async function GET() {
  const user = await getDemoUser();

  return Response.json({ user });
}
