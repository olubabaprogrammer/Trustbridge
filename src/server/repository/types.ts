import type {
  Business,
  Dispute,
  DisputeDecisionLeg,
  DisputeDecisionProgress,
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

export type DisputeDecisionLegKind = "release" | "refund";

export type DisputeDecisionAttempt = DisputeDecisionProgress & {
  id: string;
  disputeId: string;
  completedAt: string | null;
};

export type ReconcileSnapshot = {
  orders: Order[];
  payments: PaymentRecord[];
  ledgerEntries: PaymentLedgerEntry[];
  disputes: Dispute[];
  sellerTrustEvents: SellerTrustEvent[];
  decisionAttempts: DisputeDecisionAttempt[];
};

export type RepositoryClient = {
  getUsers(): Promise<User[]>;
  getBusinesses(): Promise<Business[]>;
  getBusiness(id: string): Promise<Business | null>;

  getOrders(): Promise<Order[]>;
  getOrder(id: string): Promise<Order | null>;
  createOrder(order: Order): Promise<Order>;
  updateOrder(order: Order, expectedUpdatedAt: string): Promise<Order>;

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
  updateDispute(
    dispute: Dispute,
    expectedUpdatedAt: string,
  ): Promise<Dispute>;

  getDisputeDecisionAttempt(
    disputeId: string,
  ): Promise<DisputeDecisionAttempt | null>;
  createDisputeDecisionAttempt(
    attempt: DisputeDecisionAttempt,
  ): Promise<DisputeDecisionAttempt>;
  markDisputeDecisionLegDone(
    disputeId: string,
    kind: DisputeDecisionLegKind,
  ): Promise<DisputeDecisionAttempt>;
  completeDisputeDecisionAttempt(
    disputeId: string,
  ): Promise<DisputeDecisionAttempt>;
  clearDisputeDecisionAttempt(disputeId: string): Promise<void>;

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

  getReconcileSnapshot(): Promise<ReconcileSnapshot>;
};

export type DisputeDecisionLegInput = Pick<
  DisputeDecisionLeg,
  "reference" | "idempotencyKey" | "amountKobo"
>;

export type Repository = RepositoryClient & {
  /**
   * Runs work atomically. All repository writes made through the supplied
   * transaction client commit together when work resolves, or none commit when
   * work rejects or throws. Reads through the transaction client see its own
   * uncommitted writes. Calling transaction again on the outer repository while
   * a transaction is active rejects with NestedTransactionError.
   */
  transaction<T>(work: (tx: RepositoryClient) => Promise<T>): Promise<T>;
  reset(seedNow: string): Promise<void>;
  close(): Promise<void>;
};
