import { validateOrderAgreementDraft } from "@/domain/orderAgreement";
import { readTimeZone } from "@/lib/dateOnly";
import { getSessionUser } from "@/lib/session";
import {
  claimInquiryForOrder,
  getInquiryForUser,
  releaseInquiryClaim,
} from "@/server/inquiries";
import { buildDraftOrder } from "@/server/orderDrafts";
import { canViewOrder } from "@/server/orderAccess";
import { resolveBuyerForOrder } from "@/server/orderBuyer";
import { demoStore } from "@/server/store";
import type { Order } from "@/types";

function inquiryAlreadyUsed() {
  return Response.json(
    {
      error: "This inquiry already has an order. Open it from the inquiry page.",
      code: "INQUIRY_ALREADY_CONVERTED",
    },
    { status: 409 },
  );
}

function getVisibleOrders(orders: Order[], user: Parameters<typeof canViewOrder>[1]): Order[] {
  const visible = orders.filter((order) => canViewOrder(order, user));

  return [...visible].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function GET() {
  const user = await getSessionUser();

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
  const user = await getSessionUser();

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

  const inquiryId =
    typeof body === "object" && body !== null && "inquiryId" in body
      ? body.inquiryId
      : undefined;
  const inquiry =
    typeof inquiryId === "string"
      ? await getInquiryForUser(inquiryId, user)
      : null;

  if (inquiryId !== undefined && !inquiry) {
    return Response.json(
      { error: "Inquiry not found.", code: "INQUIRY_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (inquiry?.orderId) {
    return inquiryAlreadyUsed();
  }

  // An inquiry already names its buyer, so the form's buyer is ignored.
  const buyerResolution = inquiry
    ? ({ ok: true, buyerId: inquiry.buyerId } as const)
    : await resolveBuyerForOrder(body, user, demoStore);

  if (!buyerResolution.ok && user.realm === "real") {
    return Response.json(
      {
        error: buyerResolution.message,
        code: "VALIDATION_FAILED",
        fieldErrors: {
          [user.realm === "real" ? "buyerEmail" : "buyerId"]: {
            code: "BUYER_NOT_FOUND",
            message: buyerResolution.message,
          },
        },
      },
      { status: 400 },
    );
  }

  const orderBody = {
    ...(typeof body === "object" && body !== null ? body : {}),
    ...(buyerResolution.ok ? { buyerId: buyerResolution.buyerId } : {}),
  };
  const now = new Date().toISOString();
  const validation = validateOrderAgreementDraft(orderBody, {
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
    (item) =>
      item.id === validation.value.buyerId &&
      item.role === "buyer" &&
      item.realm === user.realm,
  );

  if (!buyer) {
    const message =
      user.realm === "real"
        ? "No real buyer uses that email. Ask them to create an account first, or check the address."
        : "That buyer is not in the demo data. Choose one of the demo buyers from the list.";

    return Response.json(
      {
        error: message,
        code: "VALIDATION_FAILED",
        fieldErrors: {
          [user.realm === "real" ? "buyerEmail" : "buyerId"]: {
            code: "BUYER_NOT_FOUND",
            message,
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

  if (inquiry && !(await claimInquiryForOrder(inquiry.id, order.id, user))) {
    return inquiryAlreadyUsed();
  }

  try {
    await demoStore.createOrder(order);
  } catch (error) {
    if (inquiry) {
      await releaseInquiryClaim(inquiry.id, order.id);
    }

    throw error;
  }

  return Response.json(order, { status: 201 });
}
