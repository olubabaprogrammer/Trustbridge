import { getSessionUser } from "@/lib/session";
import { createInquiry, getInquiriesForUser } from "@/server/inquiries";
import { readInquiryText } from "@/server/inquiryInput";

export async function GET() {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      { error: "Log in to see your inquiries.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  return Response.json({ inquiries: await getInquiriesForUser(user) });
}

function invalid(error: string) {
  return Response.json({ error, code: "VALIDATION_FAILED" }, { status: 400 });
}

export async function POST(request: Request) {
  const user = await getSessionUser();

  if (!user) {
    return Response.json(
      { error: "Log in to contact a seller.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  if (user.role !== "buyer") {
    return Response.json(
      {
        error: "Only buyers can send requests to sellers.",
        code: "NOT_ALLOWED_FOR_ROLE",
      },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const itemTitle = readInquiryText(body?.itemTitle, 200);
  const description = readInquiryText(body?.description);

  if (typeof body?.businessId !== "string" || !itemTitle || !description) {
    return invalid(
      "Add a title (up to 200 characters) and a description (up to 5,000 characters).",
    );
  }

  const budget = body.targetBudgetKobo ?? null;

  if (budget !== null && (!Number.isSafeInteger(budget) || Number(budget) <= 0)) {
    return invalid("Enter a budget above zero, or leave it empty.");
  }

  const deadline = body.targetDeadline || null;

  if (
    deadline !== null &&
    (typeof deadline !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
      Number.isNaN(Date.parse(deadline)))
  ) {
    return invalid("Enter a valid target date, or leave it empty.");
  }

  const initialMessage = readInquiryText(body.initialMessage);

  if (body.initialMessage && !initialMessage) {
    return invalid("Keep your message under 5,000 characters.");
  }

  const inquiry = await createInquiry(
    {
      businessId: body.businessId,
      itemTitle,
      description,
      targetBudgetKobo: budget as number | null,
      targetDeadline: deadline,
      initialMessage,
    },
    user,
  );

  if (!inquiry) {
    return Response.json(
      { error: "Seller not found.", code: "BUSINESS_NOT_FOUND" },
      { status: 404 },
    );
  }

  return Response.json({ inquiry }, { status: 201 });
}
