import { randomUUID } from "node:crypto";

import type { Inquiry as InquiryRow, InquiryMessage as MessageRow } from "@prisma/client";

import { prisma } from "@/server/repository/prisma/schema";
import type { Inquiry, InquiryMessage, User } from "@/types";

export type CreateInquiryInput = {
  businessId: string;
  itemTitle: string;
  description: string;
  targetBudgetKobo: number | null;
  targetDeadline: string | null;
  initialMessage: string | null;
};

type InquiryWithMessages = InquiryRow & { messages: MessageRow[] };

const withMessages = {
  messages: { orderBy: { createdAt: "asc" } },
} as const;

/** The buyer or seller in the conversation. Demo and real never mix. */
export function isInquiryParticipant(
  inquiry: Pick<Inquiry, "realm" | "buyerId" | "sellerId">,
  user: User,
): boolean {
  if (inquiry.realm !== user.realm) {
    return false;
  }

  return (
    (user.role === "buyer" && inquiry.buyerId === user.id) ||
    (user.role === "seller" && inquiry.sellerId === user.id)
  );
}

/** Database filter for what a user may see. Every read goes through this. */
function visibleTo(user: User) {
  if (user.role === "reviewer") {
    return { realm: user.realm };
  }

  return user.role === "buyer"
    ? { realm: user.realm, buyerId: user.id }
    : { realm: user.realm, sellerId: user.id };
}

function toMessage(row: MessageRow): InquiryMessage {
  return {
    id: row.id,
    inquiryId: row.inquiryId,
    senderId: row.senderId,
    message: row.message,
    createdAt: row.createdAt,
  };
}

async function toInquiries(rows: InquiryWithMessages[]): Promise<Inquiry[]> {
  const [businesses, users] = await Promise.all([
    prisma.business.findMany({
      where: { id: { in: rows.map((row) => row.businessId) } },
    }),
    // Names only: emails are never sent to the other person.
    prisma.user.findMany({
      where: { id: { in: rows.flatMap((row) => [row.buyerId, row.sellerId]) } },
      select: { id: true, fullName: true },
    }),
  ]);
  const businessById = new Map(businesses.map((item) => [item.id, item]));
  const userById = new Map(users.map((item) => [item.id, item]));

  return rows.map((row) => {
    const business = businessById.get(row.businessId);

    return {
      id: row.id,
      buyerId: row.buyerId,
      businessId: row.businessId,
      sellerId: row.sellerId,
      itemTitle: row.itemTitle,
      description: row.description,
      targetBudgetKobo:
        row.targetBudgetKobo === null ? null : Number(row.targetBudgetKobo),
      targetDeadline: row.targetDeadline,
      status: row.status as Inquiry["status"],
      orderId: row.orderId,
      realm: row.realm as Inquiry["realm"],
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      messages: row.messages.map(toMessage),
      business: business
        ? {
            id: business.id,
            ownerId: business.ownerId,
            name: business.name,
            category: business.category as "fashion",
            description: business.description,
            location: business.location,
            realm: business.realm as Inquiry["realm"],
          }
        : undefined,
      buyer: userById.get(row.buyerId),
      seller: userById.get(row.sellerId),
    };
  });
}

/** Returns null when the business does not exist on the buyer's side. */
export async function createInquiry(
  input: CreateInquiryInput,
  buyer: User,
): Promise<Inquiry | null> {
  const business = await prisma.business.findUnique({
    where: { id: input.businessId },
  });

  if (!business || business.realm !== buyer.realm) {
    return null;
  }

  const now = new Date().toISOString();
  const created = await prisma.inquiry.create({
    data: {
      id: `inq_${randomUUID()}`,
      buyerId: buyer.id,
      businessId: business.id,
      sellerId: business.ownerId,
      itemTitle: input.itemTitle,
      description: input.description,
      targetBudgetKobo:
        input.targetBudgetKobo === null ? null : BigInt(input.targetBudgetKobo),
      targetDeadline: input.targetDeadline,
      status: "open",
      realm: buyer.realm,
      createdAt: now,
      updatedAt: now,
      messages: {
        create: {
          id: `msg_${randomUUID()}`,
          senderId: buyer.id,
          message: input.initialMessage ?? input.description,
          createdAt: now,
        },
      },
    },
    include: withMessages,
  });

  return (await toInquiries([created]))[0] ?? null;
}

export async function addInquiryMessage(
  inquiryId: string,
  senderId: string,
  message: string,
): Promise<InquiryMessage> {
  const now = new Date().toISOString();
  const [created] = await prisma.$transaction([
    prisma.inquiryMessage.create({
      data: {
        id: `msg_${randomUUID()}`,
        inquiryId,
        senderId,
        message,
        createdAt: now,
      },
    }),
    prisma.inquiry.update({
      where: { id: inquiryId },
      data: { updatedAt: now },
    }),
  ]);

  return toMessage(created);
}

export async function getInquiriesForUser(user: User): Promise<Inquiry[]> {
  return toInquiries(
    await prisma.inquiry.findMany({
      where: visibleTo(user),
      orderBy: { updatedAt: "desc" },
      include: withMessages,
    }),
  );
}

/** Returns null both when it does not exist and when the user may not see it. */
export async function getInquiryForUser(
  inquiryId: string,
  user: User,
): Promise<Inquiry | null> {
  const row = await prisma.inquiry.findFirst({
    where: { id: inquiryId, ...visibleTo(user) },
    include: withMessages,
  });

  return row ? ((await toInquiries([row]))[0] ?? null) : null;
}

/** Links an order once. Returns false if the inquiry already has an order. */
export async function claimInquiryForOrder(
  inquiryId: string,
  orderId: string,
  seller: User,
): Promise<boolean> {
  const { count } = await prisma.inquiry.updateMany({
    where: { id: inquiryId, orderId: null, ...visibleTo(seller) },
    data: {
      orderId,
      status: "converted",
      updatedAt: new Date().toISOString(),
    },
  });

  return count === 1;
}

/** Undoes a claim when the order could not be saved. */
export async function releaseInquiryClaim(
  inquiryId: string,
  orderId: string,
): Promise<void> {
  await prisma.inquiry.updateMany({
    where: { id: inquiryId, orderId },
    data: { orderId: null, status: "open" },
  });
}
