import { getSessionUser } from "@/lib/session";
import {
  addInquiryMessage,
  getInquiryForUser,
  isInquiryParticipant,
} from "@/server/inquiries";
import { readInquiryText } from "@/server/inquiryInput";

type InquiryRouteContext = { params: Promise<{ id: string }> };

function unauthenticated() {
  return Response.json(
    { error: "Log in to see this conversation.", code: "UNAUTHENTICATED" },
    { status: 401 },
  );
}

// The same answer for "missing" and "not yours", so ids reveal nothing.
function notFound() {
  return Response.json(
    { error: "Inquiry not found.", code: "INQUIRY_NOT_FOUND" },
    { status: 404 },
  );
}

export async function GET(_request: Request, context: InquiryRouteContext) {
  const user = await getSessionUser();

  if (!user) {
    return unauthenticated();
  }

  const { id } = await context.params;
  const inquiry = await getInquiryForUser(id, user);

  return inquiry ? Response.json({ inquiry }) : notFound();
}

export async function POST(request: Request, context: InquiryRouteContext) {
  const user = await getSessionUser();

  if (!user) {
    return unauthenticated();
  }

  const { id } = await context.params;
  const inquiry = await getInquiryForUser(id, user);

  if (!inquiry) {
    return notFound();
  }

  if (!isInquiryParticipant(inquiry, user)) {
    return Response.json(
      {
        error: "Only the buyer and seller can write in this conversation.",
        code: "NOT_ALLOWED_FOR_ROLE",
      },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    message?: unknown;
  } | null;
  const message = readInquiryText(body?.message);

  if (!message) {
    return Response.json(
      {
        error: "Write a message of up to 5,000 characters.",
        code: "VALIDATION_FAILED",
      },
      { status: 400 },
    );
  }

  return Response.json(
    { message: await addInquiryMessage(inquiry.id, user.id, message) },
    { status: 201 },
  );
}
