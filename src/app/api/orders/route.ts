import { validateOrderAgreementDraft } from "@/domain/orderAgreement";
import { readTimeZone } from "@/lib/dateOnly";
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

  return Response.json(getVisibleOrders(await demoStore.getOrders(), user));
}

// MOVE TO BACKEND (replace with real auth in Block 10): the seller identity
// comes from the demo cookie. Re-validate every field on the server.
export async function POST(request: Request) {
  const user = await getDemoUser();

  if (!user) {
    return Response.json(
      {
        error:
          "You are not signed in as a demo user. Choose a seller demo account to continue.",
        code: "UNAUTHENTICATED",
      },
      { status: 401 },
    );
  }

  if (user.role !== "seller") {
    return Response.json(
      {
        error:
          "Only sellers can create order agreements. Switch to a seller demo account.",
        code: "NOT_ALLOWED_FOR_ROLE",
      },
      { status: 403 },
    );
  }

  if (!user.businessId) {
    return Response.json(
      {
        error:
          "This demo seller has no business profile, so an order cannot be created. Switch to a seller with a business profile.",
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
      {
        error:
          "The form could not be read by the server. Reload the page and submit again.",
        code: "INVALID_REQUEST",
      },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const validation = validateOrderAgreementDraft(body, {
    now,
    timeZone: readTimeZone(body),
  });

  if (!validation.ok) {
    const count = Object.keys(validation.fieldErrors).length;

    return Response.json(
      {
        error: `Fix ${count} ${count === 1 ? "field" : "fields"} before saving.`,
        code: "VALIDATION_FAILED",
        fieldErrors: validation.fieldErrors,
      },
      { status: 400 },
    );
  }

  const buyer = (await demoStore.getUsers()).find(
    (item) => item.id === validation.value.buyerId && item.role === "buyer",
  );

  if (!buyer) {
    return Response.json(
      {
        error: "That buyer is not in the demo data. Choose one of the demo buyers from the list.",
        code: "VALIDATION_FAILED",
        fieldErrors: {
          buyerId: {
            code: "BUYER_NOT_FOUND",
            message:
              "That buyer is not in the demo data. Choose one of the demo buyers from the list.",
          },
        },
      },
      { status: 400 },
    );
  }

  const order = buildDraftOrder(
    validation.value,
    user,
    await demoStore.getOrders(),
    now,
  );

  await demoStore.createOrder(order);

  return Response.json(order, { status: 201 });
}
