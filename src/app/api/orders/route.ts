import { validateOrderAgreementDraft } from "@/domain/orderAgreement";
import { getDemoUser } from "@/lib/demoSession";
import { buildDraftOrder } from "@/server/orderDrafts";
import { demoStore } from "@/server/store";
import type { Order, User } from "@/types";

// MOVE TO BACKEND (replace with real auth in Block 10): visibility is decided
// here from the demo cookie. Never move this filtering into the browser.
function getVisibleOrders(orders: Order[], user: User): Order[] {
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

  return Response.json(getVisibleOrders(demoStore.getOrders(), user));
}

// MOVE TO BACKEND (replace with real auth in Block 10): the seller identity
// comes from the demo cookie. Re-validate every field on the server.
export async function POST(request: Request) {
  const user = await getDemoUser();

  if (!user) {
    return Response.json(
      { error: "Choose a demo user first.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  if (user.role !== "seller") {
    return Response.json(
      {
        error: "Only sellers can create order agreements.",
        code: "NOT_ALLOWED_FOR_ROLE",
      },
      { status: 403 },
    );
  }

  if (!user.businessId) {
    return Response.json(
      {
        error: "This seller has no business profile in the demo data.",
        code: "BUSINESS_MISSING",
      },
      { status: 400 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body.", code: "INVALID_REQUEST" },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const validation = validateOrderAgreementDraft(body, now);

  if (!validation.ok) {
    return Response.json(
      {
        error: "Check the highlighted fields.",
        code: "VALIDATION_FAILED",
        fieldErrors: validation.fieldErrors,
      },
      { status: 400 },
    );
  }

  const buyer = demoStore
    .getUsers()
    .find(
      (item) => item.id === validation.value.buyerId && item.role === "buyer",
    );

  if (!buyer) {
    return Response.json(
      {
        error: "Choose a demo buyer.",
        code: "VALIDATION_FAILED",
        fieldErrors: { buyerId: "Choose a demo buyer." },
      },
      { status: 400 },
    );
  }

  const order = buildDraftOrder(
    validation.value,
    user,
    demoStore.getOrders(),
    now,
  );

  demoStore.createOrder(order);

  return Response.json(order, { status: 201 });
}
