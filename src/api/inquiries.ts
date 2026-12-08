import { fetchJson, postJson } from "./client";
import type { Inquiry, InquiryMessage } from "@/types";

export type CreateInquiryPayload = {
  businessId: string;
  itemTitle: string;
  description: string;
  targetBudgetKobo?: number | null;
  targetDeadline?: string | null;
  initialMessage?: string;
};

export async function fetchInquiries(): Promise<Inquiry[]> {
  const data = await fetchJson<{ inquiries: Inquiry[] }>("/api/inquiries");
  return data.inquiries;
}

export async function fetchInquiry(id: string): Promise<Inquiry> {
  const data = await fetchJson<{ inquiry: Inquiry }>(`/api/inquiries/${id}/messages`);
  return data.inquiry;
}

export async function submitInquiry(payload: CreateInquiryPayload): Promise<Inquiry> {
  const data = await postJson<{ inquiry: Inquiry }>("/api/inquiries", payload);
  return data.inquiry;
}

export async function sendInquiryMessage(
  inquiryId: string,
  message: string,
): Promise<InquiryMessage> {
  const data = await postJson<{ message: InquiryMessage }>(
    `/api/inquiries/${inquiryId}/messages`,
    { message },
  );
  return data.message;
}
