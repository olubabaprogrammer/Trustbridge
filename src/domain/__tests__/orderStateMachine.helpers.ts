import type {
  MilestoneStatus,
  Order,
  OrderAgreement,
  OrderStatus,
} from "../../types";
import { makeAgreement, makeMilestone, makeOrder } from "./fixtures";
import type { TransitionResult } from "../orderStateMachine";

export function expectSuccess(result: TransitionResult) {
  if (!result.ok) {
    throw new Error(
      `Expected success but got ${result.error.code}: ${result.error.message}`,
    );
  }

  return result;
}

export function expectFailure(result: TransitionResult) {
  if (result.ok) {
    throw new Error("Expected failure but the transition succeeded.");
  }

  return result.error;
}

export function orderInState(
  status: OrderStatus,
  milestoneStatuses: MilestoneStatus[] = ["pending"],
  agreementOverrides: Partial<OrderAgreement> = {},
): Order {
  const milestones = milestoneStatuses.map((milestoneStatus, index) =>
    makeMilestone({
      id: `ms_${index + 1}`,
      position: index + 1,
      title: `Milestone ${index + 1}`,
      amountKobo: 50_000,
      status: milestoneStatus,
      submittedAt:
        milestoneStatus === "submitted" ||
        milestoneStatus === "approved" ||
        milestoneStatus === "disputed"
          ? "2026-10-05T00:00:00.000Z"
          : null,
      approvedAt:
        milestoneStatus === "approved" ? "2026-10-06T00:00:00.000Z" : null,
    }),
  );

  return makeOrder({
    status,
    totalAmountKobo: milestones.reduce(
      (total, milestone) => total + milestone.amountKobo,
      0,
    ),
    agreement: makeAgreement({ milestones, ...agreementOverrides }),
  });
}
