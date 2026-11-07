import { orders } from "@/data/orders";
import { getDemoUser } from "@/lib/demoSession";
import type { Order, User } from "@/types";

// MOVE TO BACKEND (replace with real auth in Block 10): visibility is decided
// here from the demo cookie. Never move this filtering into the browser.
function getVisibleOrders(user: User): Order[] {
  const visible =
    user.role === "reviewer"
      ? orders
      : orders.filter((order) =>
          user.role === "buyer"
            ? order.buyerId === user.id
            : order.sellerId === user.id,
        );

  return [...visible].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function GET() {
  const user = await getDemoUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first." },
      { status: 401 },
    );
  }

  return Response.json(getVisibleOrders(user));
}
