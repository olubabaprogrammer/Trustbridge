import { fetchJson, postJson } from "@/api/client";
import type { Dispute, DisputeReasonCategory, Order } from "@/types";

export type OpenDisputeInput = {
  reasonCategory: DisputeReasonCategory;
  description: string;
};

export type SubmitDisputeEvidenceInput = {
  description: string;
  url?: string | null;
};

export type DisputeDecisionAction = "release" | "refund" | "split";

export type DecideDisputeInput = {
  action: DisputeDecisionAction;
  amountKobo: number;
  releaseKobo?: number | null;
  refundKobo?: number | null;
  explanation: string;
};

export type OpenDisputeResponse = {
  dispute: Dispute;
  order: Order;
};

export type DisputeDecisionResponse = {
  dispute: Dispute;
  order: Order;
};

export async function getDisputes(): Promise<Dispute[]> {
  return fetchJson<Dispute[]>("/api/disputes");
}

export async function getDispute(id: string): Promise<Dispute> {
  return fetchJson<Dispute>(`/api/disputes/${encodeURIComponent(id)}`);
}

export async function getOrderDisputes(orderId: string): Promise<Dispute[]> {
  return fetchJson<Dispute[]>(
    `/api/orders/${encodeURIComponent(orderId)}/disputes`,
  );
}

export async function openDispute(
  orderId: string,
  input: OpenDisputeInput,
): Promise<OpenDisputeResponse> {
  return postJson<OpenDisputeResponse>(
    `/api/orders/${encodeURIComponent(orderId)}/disputes`,
    input,
  );
}

export async function submitDisputeEvidence(
  disputeId: string,
  input: SubmitDisputeEvidenceInput,
): Promise<{ dispute: Dispute; disclaimer: string }> {
  return postJson<{ dispute: Dispute; disclaimer: string }>(
    `/api/disputes/${encodeURIComponent(disputeId)}/evidence`,
    input,
  );
}

export async function takeDisputeCase(
  disputeId: string,
): Promise<{ dispute: Dispute }> {
  return postJson<{ dispute: Dispute }>(
    `/api/disputes/${encodeURIComponent(disputeId)}/take`,
  );
}

export async function decideDispute(
  disputeId: string,
  input: DecideDisputeInput,
): Promise<DisputeDecisionResponse> {
  return postJson<DisputeDecisionResponse>(
    `/api/disputes/${encodeURIComponent(disputeId)}/decide`,
    input,
  );
}

export async function withdrawDispute(
  disputeId: string,
): Promise<DisputeDecisionResponse> {
  return postJson<DisputeDecisionResponse>(
    `/api/disputes/${encodeURIComponent(disputeId)}/withdraw`,
  );
}
