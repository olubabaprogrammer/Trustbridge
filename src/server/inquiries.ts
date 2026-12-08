import { prisma } from "@/server/repository/prisma/schema";
import type { Inquiry, InquiryMessage, Realm } from "@/types";

export type CreateInquiryInput = {
  buyerId: string;
  businessId: string;
  itemTitle: string;
  description: string;
  targetBudgetKobo?: number | null;
  targetDeadline?: string | null;
  initialMessage?: string;
  realm?: Realm;
};

export async function createInquiry(input: CreateInquiryInput): Promise<Inquiry> {
  const business = await prisma.business.findUnique({
    where: { id: input.businessId },
  });

  if (!business) {
    throw new Error("Business not found");
  }

  const now = new Date().toISOString();
  const inquiryId = `inq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const created = await prisma.$transaction(async (tx) => {
    const inq = await tx.inquiry.create({
      data: {
        id: inquiryId,
        buyerId: input.buyerId,
        businessId: input.businessId,
        sellerId: business.ownerId,
        itemTitle: input.itemTitle.trim(),
        description: input.description.trim(),
        targetBudgetKobo: input.targetBudgetKobo ? BigInt(input.targetBudgetKobo) : null,
        targetDeadline: input.targetDeadline ?? null,
        status: "open",
        realm: input.realm ?? "demo",
        createdAt: now,
        updatedAt: now,
      },
    });

    const firstMsg = input.initialMessage?.trim() || input.description.trim();
    if (firstMsg) {
      await tx.inquiryMessage.create({
        data: {
          id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          inquiryId,
          senderId: input.buyerId,
          message: firstMsg,
          createdAt: now,
        },
      });
    }

    return inq;
  });

  return getInquiryById(created.id) as Promise<Inquiry>;
}

export async function addInquiryMessage(
  inquiryId: string,
  senderId: string,
  message: string,
): Promise<InquiryMessage> {
  const now = new Date().toISOString();
  const msgId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const created = await prisma.$transaction(async (tx) => {
    const msg = await tx.inquiryMessage.create({
      data: {
        id: msgId,
        inquiryId,
        senderId,
        message: message.trim(),
        createdAt: now,
      },
    });

    await tx.inquiry.update({
      where: { id: inquiryId },
      data: { updatedAt: now },
    });

    return msg;
  });

  return {
    id: created.id,
    inquiryId: created.inquiryId,
    senderId: created.senderId,
    message: created.message,
    createdAt: created.createdAt,
  };
}

export async function getInquiriesForUser(
  userId: string,
  role: "buyer" | "seller" | "reviewer",
): Promise<Inquiry[]> {
  const where =
    role === "seller"
      ? { sellerId: userId }
      : role === "buyer"
      ? { buyerId: userId }
      : {};

  const items = await prisma.inquiry.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  const businesses = await prisma.business.findMany();
  const users = await prisma.user.findMany();

  const businessMap = new Map(businesses.map((b) => [b.id, b]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  return items.map((inq) => {
    const rawBiz = businessMap.get(inq.businessId);
    const rawBuyer = userMap.get(inq.buyerId);
    const rawSeller = userMap.get(inq.sellerId);

    return {
      id: inq.id,
      buyerId: inq.buyerId,
      businessId: inq.businessId,
      sellerId: inq.sellerId,
      itemTitle: inq.itemTitle,
      description: inq.description,
      targetBudgetKobo: inq.targetBudgetKobo ? Number(inq.targetBudgetKobo) : null,
      targetDeadline: inq.targetDeadline,
      status: inq.status as Inquiry["status"],
      orderId: inq.orderId,
      realm: inq.realm as Inquiry["realm"],
      createdAt: inq.createdAt,
      updatedAt: inq.updatedAt,
      messages: inq.messages.map((m) => ({
        id: m.id,
        inquiryId: m.inquiryId,
        senderId: m.senderId,
        message: m.message,
        createdAt: m.createdAt,
      })),
      business: rawBiz ? {
        id: rawBiz.id,
        ownerId: rawBiz.ownerId,
        name: rawBiz.name,
        category: rawBiz.category as "fashion",
        description: rawBiz.description,
        location: rawBiz.location,
        realm: rawBiz.realm as Inquiry["realm"],
      } : undefined,
      buyer: rawBuyer ? {
        id: rawBuyer.id,
        fullName: rawBuyer.fullName,
        email: rawBuyer.email,
        role: rawBuyer.role as "buyer",
        businessId: rawBuyer.businessId,
        realm: rawBuyer.realm as Inquiry["realm"],
        createdAt: rawBuyer.createdAt,
      } : undefined,
      seller: rawSeller ? {
        id: rawSeller.id,
        fullName: rawSeller.fullName,
        email: rawSeller.email,
        role: rawSeller.role as "seller",
        businessId: rawSeller.businessId,
        realm: rawSeller.realm as Inquiry["realm"],
        createdAt: rawSeller.createdAt,
      } : undefined,
    };
  });
}

export async function getInquiryById(inquiryId: string): Promise<Inquiry | null> {
  const inq = await prisma.inquiry.findUnique({
    where: { id: inquiryId },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!inq) {
    return null;
  }

  const business = await prisma.business.findUnique({
    where: { id: inq.businessId },
  });
  const buyer = await prisma.user.findUnique({
    where: { id: inq.buyerId },
  });
  const seller = await prisma.user.findUnique({
    where: { id: inq.sellerId },
  });

  return {
    id: inq.id,
    buyerId: inq.buyerId,
    businessId: inq.businessId,
    sellerId: inq.sellerId,
    itemTitle: inq.itemTitle,
    description: inq.description,
    targetBudgetKobo: inq.targetBudgetKobo ? Number(inq.targetBudgetKobo) : null,
    targetDeadline: inq.targetDeadline,
    status: inq.status as Inquiry["status"],
    orderId: inq.orderId,
    realm: inq.realm as Inquiry["realm"],
    createdAt: inq.createdAt,
    updatedAt: inq.updatedAt,
    messages: inq.messages.map((m) => ({
      id: m.id,
      inquiryId: m.inquiryId,
      senderId: m.senderId,
      message: m.message,
      createdAt: m.createdAt,
    })),
    business: business ? {
      id: business.id,
      ownerId: business.ownerId,
      name: business.name,
      category: business.category as "fashion",
      description: business.description,
      location: business.location,
      realm: business.realm as Inquiry["realm"],
    } : undefined,
    buyer: buyer ? {
      id: buyer.id,
      fullName: buyer.fullName,
      email: buyer.email,
      role: buyer.role as "buyer",
      businessId: buyer.businessId,
      realm: buyer.realm as Inquiry["realm"],
      createdAt: buyer.createdAt,
    } : undefined,
    seller: seller ? {
      id: seller.id,
      fullName: seller.fullName,
      email: seller.email,
      role: seller.role as "seller",
      businessId: seller.businessId,
      realm: seller.realm as Inquiry["realm"],
      createdAt: seller.createdAt,
    } : undefined,
  };
}
