import type {
  Business,
  Dispute,
  EvidenceItem,
  Order,
  PaymentLedgerEntry,
  PaymentRecord,
  SellerTrustEvent,
  SellerVerification,
  User,
} from "@/types";

export type LedgerAppendResult = {
  entry: PaymentLedgerEntry;
  appended: boolean;
};

export type TrustEventAppendResult = {
  event: SellerTrustEvent;
  appended: boolean;
};

export type RepositoryClient = {
  getUsers(): Promise<User[]>;
  getBusinesses(): Promise<Business[]>;
  getBusiness(id: string): Promise<Business | null>;

  getOrders(): Promise<Order[]>;
  getOrder(id: string): Promise<Order | null>;
  createOrder(order: Order): Promise<Order>;
  updateOrder(order: Order): Promise<Order>;

  getPayments(): Promise<PaymentRecord[]>;
  getPaymentByReference(reference: string): Promise<PaymentRecord | null>;
  createPayment(payment: PaymentRecord): Promise<PaymentRecord>;
  updatePayment(payment: PaymentRecord): Promise<PaymentRecord>;

  getLedgerEntries(): Promise<PaymentLedgerEntry[]>;
  appendLedgerEntry(entry: PaymentLedgerEntry): Promise<LedgerAppendResult>;

  getEvidenceByOrderId(orderId: string): Promise<EvidenceItem[]>;
  getEvidenceByMilestoneId(milestoneId: string): Promise<EvidenceItem[]>;
  createEvidence(evidence: EvidenceItem): Promise<EvidenceItem>;

  getDisputes(): Promise<Dispute[]>;
  getDispute(id: string): Promise<Dispute | null>;
  getDisputesByOrderId(orderId: string): Promise<Dispute[]>;
  createDispute(dispute: Dispute): Promise<Dispute>;
  updateDispute(dispute: Dispute): Promise<Dispute>;

  getSellerTrustEvents(): Promise<SellerTrustEvent[]>;
  getSellerTrustEventsBySellerId(
    sellerId: string,
  ): Promise<SellerTrustEvent[]>;
  appendSellerTrustEvent(
    event: SellerTrustEvent,
  ): Promise<TrustEventAppendResult>;

  getVerifications(): Promise<SellerVerification[]>;
  getVerificationByBusinessId(
    businessId: string,
  ): Promise<SellerVerification | null>;
};

export type Repository = RepositoryClient & {
  transaction<T>(work: (tx: RepositoryClient) => Promise<T>): Promise<T>;
  reset(seedNow: string): Promise<void>;
  close(): Promise<void>;
};
