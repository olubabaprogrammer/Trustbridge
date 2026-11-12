import type {
  BusinessCategory,
  Realm,
  CompletionTiming,
  DemoVerificationCheckName,
  DemoVerificationStatus,
  DisputeOutcome,
  OrderStatus,
} from "./index";

export type PublicVerificationCheck = {
  name: DemoVerificationCheckName;
  status: DemoVerificationStatus;
  checkedAt: string | null;
  explanation: string;
};

export type PublicSellerStatistics = {
  sampleSize: number;
  period: {
    startDate: string;
    endDate: string;
  };
  completedCount: number;
  onTimeCount: number;
  lateCount: number;
  resolvedBuyerUpheld: number;
  resolvedSellerUpheld: number;
  resolvedSplit: number;
  largestOrderBand: string | null;
  allTimeCompleted: {
    count: number;
    label: string;
  };
  smallSample: boolean;
  smallSampleMessage: string | null;
  summaries: {
    onTime: string;
    completedOrders: string;
    disputes: string;
  };
};

export type PublicSellerProfile = {
  businessId: string;
  realm: Realm;
  businessName: string;
  category: BusinessCategory;
  location: string;
  memberSince: string | null;
  memberSinceLabel: string;
  verification: {
    simulated: true;
    checks: PublicVerificationCheck[];
  };
  statistics: PublicSellerStatistics;
  explanations: {
    calculations: string;
    verification: string;
    limits: string;
  };
};

export type TrackRecordCount =
  | "completed"
  | "on_time"
  | "resolved_dispute";

export type SellerTrackRecordEvent = {
  id: string;
  kind: "completed" | "cancelled" | "dispute";
  orderReference: string | null;
  orderTitle: string | null;
  orderValueKobo: number | null;
  occurredAt: string;
  recordedAt: string;
  countedInPublicStats: boolean;
  countsToward: TrackRecordCount[];
  reason: string;
  timing?: CompletionTiming;
  deadlineDate?: string;
  deliveredDate?: string;
  completedDate?: string;
  cancelledBy?: "buyer" | "seller";
  fromStatus?: OrderStatus;
  disputeOutcome?: DisputeOutcome;
};

export type SellerTrackRecord = {
  seller: {
    sellerId: string;
    businessId: string | null;
    sellerName: string;
  };
  generatedAt: string;
  window: {
    startDate: string;
    endDate: string;
  };
  events: SellerTrackRecordEvent[];
};
