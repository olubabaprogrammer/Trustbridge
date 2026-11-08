import { demoStore, type DemoStore } from "@/server/store";
import type {
  PaymentLedgerEntry,
  PaymentLedgerEntryType,
  PaymentRecord,
  PaymentType,
} from "@/types";

export type PaymentLedgerSummary = {
  fundedKobo: number;
  releasedKobo: number;
  refundedKobo: number;
  heldKobo: number;
};

export type LedgerErrorCode =
  | "LEDGER_INVALID_AMOUNT"
  | "LEDGER_IDEMPOTENCY_CONFLICT"
  | "LEDGER_PAYMENT_NOT_FOUND"
  | "LEDGER_PAYMENT_NOT_SUCCEEDED"
  | "LEDGER_PAYMENT_MISMATCH"
  | "LEDGER_EXCEEDS_FUNDED";

export type LedgerValidationResult =
  | { ok: true; duplicate: false }
  | { ok: true; duplicate: true; existingEntry: PaymentLedgerEntry }
  | { ok: false; code: LedgerErrorCode; message: string };

export type LedgerRecordResult =
  | {
      ok: true;
      appended: boolean;
      entry: PaymentLedgerEntry;
    }
  | { ok: false; code: LedgerErrorCode; message: string };

type LedgerStore = Pick<DemoStore, "getLedgerEntries" | "appendLedgerEntry">;

const ledgerTypeByPaymentType: Record<
  PaymentType,
  PaymentLedgerEntryType
> = {
  funding: "funded",
  milestone_release: "released",
  refund: "refunded",
};

export function summarizeLedgerEntries(
  entries: PaymentLedgerEntry[],
): PaymentLedgerSummary {
  const summary = entries.reduce(
    (totals, entry) => {
      if (entry.type === "funded") {
        totals.fundedKobo += entry.amountKobo;
      } else if (entry.type === "released") {
        totals.releasedKobo += entry.amountKobo;
      } else {
        totals.refundedKobo += entry.amountKobo;
      }

      return totals;
    },
    { fundedKobo: 0, releasedKobo: 0, refundedKobo: 0 },
  );

  return {
    ...summary,
    heldKobo: summary.fundedKobo - summary.releasedKobo - summary.refundedKobo,
  };
}

function sameLedgerOperation(
  existing: PaymentLedgerEntry,
  entry: PaymentLedgerEntry,
): boolean {
  return (
    existing.paymentReference === entry.paymentReference &&
    existing.orderId === entry.orderId &&
    existing.milestoneId === entry.milestoneId &&
    existing.type === entry.type &&
    existing.amountKobo === entry.amountKobo
  );
}

export function validateLedgerEntry(input: {
  entry: PaymentLedgerEntry;
  payment: PaymentRecord | null;
  existingEntries: PaymentLedgerEntry[];
}): LedgerValidationResult {
  const { entry, payment, existingEntries } = input;

  if (!Number.isSafeInteger(entry.amountKobo) || entry.amountKobo <= 0) {
    return {
      ok: false,
      code: "LEDGER_INVALID_AMOUNT",
      message: "Ledger amounts must be positive whole kobo.",
    };
  }

  const existingWithKey = existingEntries.find(
    (item) => item.idempotencyKey === entry.idempotencyKey,
  );

  if (existingWithKey) {
    if (sameLedgerOperation(existingWithKey, entry)) {
      return { ok: true, duplicate: true, existingEntry: existingWithKey };
    }

    return {
      ok: false,
      code: "LEDGER_IDEMPOTENCY_CONFLICT",
      message:
        "This idempotency key was already used for a different ledger entry.",
    };
  }

  if (!payment) {
    return {
      ok: false,
      code: "LEDGER_PAYMENT_NOT_FOUND",
      message: "The payment record for this ledger entry does not exist.",
    };
  }

  if (
    payment.orderId !== entry.orderId ||
    payment.reference !== entry.paymentReference ||
    payment.milestoneId !== entry.milestoneId ||
    payment.amountKobo !== entry.amountKobo ||
    ledgerTypeByPaymentType[payment.type] !== entry.type
  ) {
    return {
      ok: false,
      code: "LEDGER_PAYMENT_MISMATCH",
      message:
        "The ledger entry does not match its payment record's order, reference, milestone, type and amount.",
    };
  }

  if (payment.status !== "succeeded") {
    return {
      ok: false,
      code: "LEDGER_PAYMENT_NOT_SUCCEEDED",
      message: "Only a succeeded payment can write a ledger entry.",
    };
  }

  if (entry.type !== "funded") {
    const orderEntries = existingEntries.filter(
      (item) => item.orderId === entry.orderId,
    );
    const summary = summarizeLedgerEntries(orderEntries);
    const alreadyReleased = summary.releasedKobo + summary.refundedKobo;

    if (alreadyReleased + entry.amountKobo > summary.fundedKobo) {
      return {
        ok: false,
        code: "LEDGER_EXCEEDS_FUNDED",
        message:
          "Released plus refunded amounts cannot exceed the funded amount.",
      };
    }
  }

  return { ok: true, duplicate: false };
}

export function createPaymentLedger(store: LedgerStore) {
  return {
    record(input: {
      entry: PaymentLedgerEntry;
      payment: PaymentRecord | null;
    }): LedgerRecordResult {
      const existingEntries = store.getLedgerEntries();
      const validation = validateLedgerEntry({
        entry: input.entry,
        payment: input.payment,
        existingEntries,
      });

      if (!validation.ok) {
        return validation;
      }

      if (validation.duplicate) {
        return {
          ok: true,
          appended: false,
          entry: validation.existingEntry,
        };
      }

      const result = store.appendLedgerEntry(input.entry);

      return {
        ok: true,
        appended: result.appended,
        entry: result.entry,
      };
    },

    getEntries(orderId?: string): PaymentLedgerEntry[] {
      const entries = store.getLedgerEntries();

      return orderId
        ? entries.filter((entry) => entry.orderId === orderId)
        : entries;
    },

    getSummary(orderId: string): PaymentLedgerSummary {
      return summarizeLedgerEntries(
        store
          .getLedgerEntries()
          .filter((entry) => entry.orderId === orderId),
      );
    },
  };
}

export const paymentLedger = createPaymentLedger(demoStore);
