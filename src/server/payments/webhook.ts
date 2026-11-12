import { demoStore } from "@/server/store";
import type { PaymentEvent, PaymentLedgerEntry } from "@/types";
import { isPaymentEventFresh, verifyPaymentEventSignature } from "./config";
import { createPaymentLedger } from "./ledger";
import { processPaymentEvent } from "./paymentEvents";
import type { RepositoryClient } from "@/server/repository/types";
import type { PaymentEventResult } from "./provider";

const statusByErrorCode: Record<string, number> = {
  PAYMENT_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  PAYMENT_AMOUNT_MISMATCH: 400,
  PAYMENT_CURRENCY_MISMATCH: 400,
  PAYMENT_TYPE_MISMATCH: 400,
  PAYMENT_ALREADY_SUCCEEDED: 409,
  MILESTONE_NOT_FOUND: 404,
  RELEASE_AMOUNT_MISMATCH: 400,
  INVALID_TRANSITION: 409,
  NOT_ALLOWED_FOR_ROLE: 403,
  ACTOR_NOT_PARTY: 403,
  GUARD_FAILED: 409,
  LEDGER_INVALID_AMOUNT: 400,
  LEDGER_IDEMPOTENCY_CONFLICT: 409,
  LEDGER_PAYMENT_NOT_FOUND: 404,
  LEDGER_PAYMENT_NOT_SUCCEEDED: 409,
  LEDGER_PAYMENT_MISMATCH: 400,
  LEDGER_EXCEEDS_FUNDED: 409,
};

function invalidRequest(error: string): PaymentEventResult {
  return {
    status: 400,
    body: { error, code: "INVALID_REQUEST" },
  };
}

export async function handlePaymentEvent(input: {
  rawBody: string;
  signature: string | null;
  now?: number;
  store?: RepositoryClient;
}): Promise<PaymentEventResult> {
  if (input.store) {
    return handlePaymentEventInStore(input, input.store);
  }

  return demoStore.transaction((tx) => handlePaymentEventInStore(input, tx));
}

async function handlePaymentEventInStore(
  {
    rawBody,
    signature,
    now = Date.now(),
  }: {
    rawBody: string;
    signature: string | null;
    now?: number;
  },
  store: RepositoryClient,
): Promise<PaymentEventResult> {
  const ledger = createPaymentLedger(store);
  if (!signature || !verifyPaymentEventSignature(rawBody, signature)) {
    return {
      status: 401,
      body: { error: "Invalid payment signature.", code: "INVALID_SIGNATURE" },
    };
  }

  let payload: unknown;

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return invalidRequest("Invalid JSON body.");
  }

  if (typeof payload !== "object" || payload === null) {
    return invalidRequest("Invalid payment event.");
  }

  const record = payload as Record<string, unknown>;

  if (
    typeof record.eventId !== "string" ||
    typeof record.paymentReference !== "string" ||
    (record.type !== "funding.succeeded" &&
      record.type !== "funding.failed" &&
      record.type !== "release.succeeded" &&
      record.type !== "refund.succeeded") ||
    typeof record.amountKobo !== "number" ||
    typeof record.currency !== "string" ||
    typeof record.timestamp !== "string"
  ) {
    return invalidRequest("Invalid payment event.");
  }

  if (!Number.isFinite(Date.parse(record.timestamp))) {
    return invalidRequest("Invalid payment event timestamp.");
  }

  if (!isPaymentEventFresh(record.timestamp, now)) {
    return {
      status: 400,
      body: { error: "Payment event is too old.", code: "STALE_EVENT" },
    };
  }

  const event: PaymentEvent = {
    eventId: record.eventId,
    paymentReference: record.paymentReference,
    type: record.type,
    amountKobo: record.amountKobo,
    currency: record.currency as PaymentEvent["currency"],
    timestamp: record.timestamp,
  };

  const payment = await store.getPaymentByReference(
    event.paymentReference,
  );
  const order = payment ? await store.getOrder(payment.orderId) : null;
  const outcome = processPaymentEvent({ event, payment, order });

  if (!outcome.ok) {
    return {
      status: statusByErrorCode[outcome.code] ?? 400,
      body: { error: outcome.message, code: outcome.code },
    };
  }

  if (outcome.result === "duplicate") {
    return {
      status: 200,
      body: { processed: false, result: "duplicate" },
    };
  }

  if (outcome.result === "failed") {
    if (payment) {
      payment.eventId = event.eventId;
      payment.status = "failed";
      await store.updatePayment(payment);
    }

    return {
      status: 200,
      body: { processed: true, result: "failed", order: outcome.order },
    };
  }

  if (!payment) {
    return {
      status: 404,
      body: {
        error: "No payment exists for this reference.",
        code: "PAYMENT_NOT_FOUND",
      },
    };
  }

  payment.eventId = event.eventId;
  payment.status = "succeeded";

  if (outcome.result === "released") {
    const releaseEntry: PaymentLedgerEntry = {
      id: `led_${payment.reference}_released`,
      paymentReference: payment.reference,
      orderId: payment.orderId,
      milestoneId: payment.milestoneId,
      type: "released",
      amountKobo: payment.amountKobo,
      idempotencyKey:
        payment.idempotencyKey ??
        `release:${payment.orderId}:${payment.milestoneId ?? "order"}`,
      createdAt: event.timestamp,
    };
    const releaseResult = await ledger.record({
      entry: releaseEntry,
      payment,
    });

    if (!releaseResult.ok) {
      return {
        status: statusByErrorCode[releaseResult.code] ?? 400,
        body: { error: releaseResult.message, code: releaseResult.code },
      };
    }

    await store.updatePayment(payment);

    return {
      status: 200,
      body: { processed: true, result: "released", order: outcome.order },
    };
  }

  if (outcome.result === "refunded") {
    const refundEntry: PaymentLedgerEntry = {
      id: `led_${payment.reference}_refunded`,
      paymentReference: payment.reference,
      orderId: payment.orderId,
      milestoneId: payment.milestoneId,
      type: "refunded",
      amountKobo: payment.amountKobo,
      idempotencyKey:
        payment.idempotencyKey ?? `refund:${payment.reference}`,
      createdAt: event.timestamp,
    };
    const refundResult = await ledger.record({
      entry: refundEntry,
      payment,
    });

    if (!refundResult.ok) {
      return {
        status: statusByErrorCode[refundResult.code] ?? 400,
        body: { error: refundResult.message, code: refundResult.code },
      };
    }

    await store.updatePayment(payment);

    return {
      status: 200,
      body: { processed: true, result: "refunded", order: outcome.order },
    };
  }

  const ledgerEntry: PaymentLedgerEntry = {
    id: `led_${payment.reference}_funded`,
    paymentReference: payment.reference,
    orderId: payment.orderId,
    milestoneId: payment.milestoneId,
    type: "funded",
    amountKobo: payment.amountKobo,
    idempotencyKey: `funding:${payment.reference}`,
    createdAt: event.timestamp,
  };
  const ledgerResult = await ledger.record({
    entry: ledgerEntry,
    payment,
  });

  if (!ledgerResult.ok) {
    return {
      status: statusByErrorCode[ledgerResult.code] ?? 400,
      body: { error: ledgerResult.message, code: ledgerResult.code },
    };
  }

  await store.updatePayment(payment);

  if (order) {
    await store.updateOrder(outcome.order, order.version);
  }

  return {
    status: 200,
    body: { processed: true, result: "funded", order: outcome.order },
  };
}
