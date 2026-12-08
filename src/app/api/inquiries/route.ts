import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { createInquiry, getInquiriesForUser } from "@/server/inquiries";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const inquiries = await getInquiriesForUser(user.id, user.role);
    return NextResponse.json({ inquiries });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load inquiries" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { businessId, itemTitle, description, targetBudgetKobo, targetDeadline, initialMessage } = body;

    if (!businessId || !itemTitle || !description) {
      return NextResponse.json(
        { error: "Business ID, title, and description are required" },
        { status: 400 },
      );
    }

    const inquiry = await createInquiry({
      buyerId: user.id,
      businessId,
      itemTitle,
      description,
      targetBudgetKobo: targetBudgetKobo ? Number(targetBudgetKobo) : null,
      targetDeadline,
      initialMessage,
      realm: user.realm,
    });

    return NextResponse.json({ inquiry }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create inquiry" },
      { status: 500 },
    );
  }
}
