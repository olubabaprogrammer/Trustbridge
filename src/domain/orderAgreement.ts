import {
  formatDateOnly,
  getDateOnlyInTimeZone,
  normaliseTimeZone,
} from "@/lib/dateOnly";
import { formatCurrency } from "@/lib/format";

export type MilestoneDraft = {
  title: string;
  amount: string;
  dueDate: string;
};

export type OrderAgreementDraft = {
  buyerId: string;
  title: string;
  description: string;
  quantity: string;
  totalPrice: string;
  deliveryDeadline: string;
  acceptanceCriteria: string;
  cancellationTerms: string;
  refundTerms: string;
  milestones: MilestoneDraft[];
  timeZone?: string;
};

export type ValidatedMilestone = {
  title: string;
  amountKobo: number;
  dueDate: string;
};

export type ValidatedOrderAgreement = {
  buyerId: string;
  title: string;
  description: string;
  quantity: number;
  totalAmountKobo: number;
  deliveryDeadline: string;
  acceptanceCriteria: string;
  cancellationTerms: string;
  refundTerms: string;
  milestones: ValidatedMilestone[];
};

export type OrderAgreementFieldError = {
  code: string;
  message: string;
};

export type OrderAgreementFieldErrors = Record<
  string,
  OrderAgreementFieldError
>;

export type OrderAgreementValidationOptions = {
  now?: string;
  timeZone?: string;
};

export type OrderAgreementValidationResult =
  | { ok: true; value: ValidatedOrderAgreement }
  | { ok: false; fieldErrors: OrderAgreementFieldErrors };

const NAIRA_PATTERN = /^\d+(\.\d{1,2})?$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const QUANTITY_PATTERN = /^\d+$/;
const MAX_ECHO_LENGTH = 30;

export function truncateForMessage(
  value: string,
  maxLength = MAX_ECHO_LENGTH,
): string {
  return value.length > maxLength
    ? `${value.slice(0, maxLength)}…`
    : value;
}

function fieldError(
  code: string,
  message: string,
): OrderAgreementFieldError {
  return { code, message };
}

export function parseNairaToKobo(value: string): number | null {
  const normalised = value.replace(/,/g, "").trim();

  if (!NAIRA_PATTERN.test(normalised)) {
    return null;
  }

  const kobo = Math.round(Number(normalised) * 100);

  if (!Number.isSafeInteger(kobo) || kobo <= 0) {
    return null;
  }

  return kobo;
}

function toEndOfDayIso(value: string): string | null {
  if (!DATE_PATTERN.test(value)) {
    return null;
  }

  const date = new Date(`${value}T23:59:59.999Z`);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  if (date.toISOString().slice(0, 10) !== value) {
    return null;
  }

  return date.toISOString();
}

function readRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];

  return typeof value === "string" ? value.trim() : "";
}

export function validateOrderAgreementDraft(
  input: unknown,
  options: OrderAgreementValidationOptions | string = {},
): OrderAgreementValidationResult {
  const context =
    typeof options === "string" ? { now: options } : options;
  const nowIso = context.now ?? new Date().toISOString();
  const timeZone = normaliseTimeZone(context.timeZone);
  const todayDate = getDateOnlyInTimeZone(nowIso, timeZone);
  const todayLabel = formatDateOnly(todayDate);

  const record = readRecord(input);

  if (!record) {
    return {
      ok: false,
      fieldErrors: {
        form: fieldError(
          "INVALID_FORM",
          "The form could not be read. Reload the page and try again.",
        ),
      },
    };
  }

  const fieldErrors: OrderAgreementFieldErrors = {};

  const buyerId = readString(record, "buyerId");
  if (!buyerId) {
    fieldErrors.buyerId = fieldError(
      "REQUIRED",
      "Buyer is required. Choose one of the demo buyers from the list.",
    );
  }

  const title = readString(record, "title");
  if (!title) {
    fieldErrors.title = fieldError(
      "REQUIRED",
      "Order title is required. Enter a short name for the order.",
    );
  }

  const description = readString(record, "description");
  if (!description) {
    fieldErrors.description = fieldError(
      "REQUIRED",
      "Item description is required. Describe the fabric, style and fit.",
    );
  }

  const quantityText = readString(record, "quantity");
  const quantity = Number(quantityText);
  if (!quantityText) {
    fieldErrors.quantity = fieldError(
      "REQUIRED",
      "Quantity is required. Enter a whole number of 1 or more.",
    );
  } else if (
    !QUANTITY_PATTERN.test(quantityText) ||
    !Number.isSafeInteger(quantity) ||
    quantity <= 0
  ) {
    fieldErrors.quantity = fieldError(
      "INVALID_QUANTITY",
      `Quantity must be a whole number of 1 or more. You entered “${truncateForMessage(quantityText)}”.`,
    );
  }

  const totalPriceText = readString(record, "totalPrice");
  const totalAmountKobo = totalPriceText
    ? parseNairaToKobo(totalPriceText)
    : null;
  if (!totalPriceText) {
    fieldErrors.totalPrice = fieldError(
      "REQUIRED",
      "Total price is required. Enter the full order amount in ₦.",
    );
  } else if (totalAmountKobo === null) {
    fieldErrors.totalPrice = fieldError(
      "INVALID_AMOUNT",
      `Total price must be more than ₦0. Enter a number in ₦. You entered “${truncateForMessage(totalPriceText)}”.`,
    );
  }

  const deliveryDeadlineText = readString(record, "deliveryDeadline");
  const deliveryDeadline = deliveryDeadlineText
    ? toEndOfDayIso(deliveryDeadlineText)
    : null;
  if (!deliveryDeadlineText) {
    fieldErrors.deliveryDeadline = fieldError(
      "REQUIRED",
      `Delivery deadline is required. Pick a date on or after today (${todayLabel}).`,
    );
  } else if (!deliveryDeadline) {
    fieldErrors.deliveryDeadline = fieldError(
      "INVALID_DATE",
      "Delivery deadline is not a valid date. Pick a date from the calendar.",
    );
  } else if (deliveryDeadlineText < todayDate) {
    fieldErrors.deliveryDeadline = fieldError(
      "DATE_IN_PAST",
      `Delivery deadline must be today or later. Choose a date on or after today (${todayLabel}). You entered ${formatDateOnly(deliveryDeadlineText)}.`,
    );
  }

  const acceptanceCriteria = readString(record, "acceptanceCriteria");
  if (!acceptanceCriteria) {
    fieldErrors.acceptanceCriteria = fieldError(
      "REQUIRED",
      "Acceptance criteria are required. Describe what a correctly completed order looks like.",
    );
  }

  const cancellationTerms = readString(record, "cancellationTerms");
  if (!cancellationTerms) {
    fieldErrors.cancellationTerms = fieldError(
      "REQUIRED",
      "Cancellation terms are required. Say when the buyer or seller may cancel.",
    );
  }

  const refundTerms = readString(record, "refundTerms");
  if (!refundTerms) {
    fieldErrors.refundTerms = fieldError(
      "REQUIRED",
      "Refund terms are required. Say how refunds work if an order is cancelled or disputed.",
    );
  }

  const rawMilestones = Array.isArray(record.milestones)
    ? record.milestones
    : [];
  const milestones: ValidatedMilestone[] = [];

  if (rawMilestones.length === 0) {
    fieldErrors.milestones = fieldError(
      "MILESTONE_REQUIRED",
      "At least one milestone is required. Choose “Add milestone” to add the first paid step.",
    );
  }

  rawMilestones.forEach((rawMilestone, index) => {
    const milestone = readRecord(rawMilestone);
    const prefix = `milestones.${index}`;
    const milestoneLabel = `Milestone ${index + 1}`;

    if (!milestone) {
      fieldErrors[prefix] = fieldError(
        "MILESTONE_INVALID",
        `${milestoneLabel} could not be read. Remove it and add it again.`,
      );
      return;
    }

    const milestoneTitle = readString(milestone, "title");
    if (!milestoneTitle) {
      fieldErrors[`${prefix}.title`] = fieldError(
        "REQUIRED",
        `${milestoneLabel} needs a name. Enter a short name.`,
      );
    }

    const amountText = readString(milestone, "amount");
    const amountKobo = amountText ? parseNairaToKobo(amountText) : null;
    if (!amountText) {
      fieldErrors[`${prefix}.amount`] = fieldError(
        "REQUIRED",
        `${milestoneLabel} needs an amount. Enter how much this milestone is worth in ₦.`,
      );
    } else if (amountKobo === null) {
      fieldErrors[`${prefix}.amount`] = fieldError(
        "INVALID_AMOUNT",
        `${milestoneLabel} amount must be more than ₦0. Enter a number in ₦. You entered “${truncateForMessage(amountText)}”.`,
      );
    }

    const dueDateText = readString(milestone, "dueDate");
    const dueDate = dueDateText ? toEndOfDayIso(dueDateText) : null;
    if (!dueDateText) {
      const fix =
        deliveryDeadline && deliveryDeadlineText
          ? `Pick a date on or before the delivery deadline (${formatDateOnly(deliveryDeadlineText)}).`
          : `Pick a date on or after today (${todayLabel}).`;

      fieldErrors[`${prefix}.dueDate`] = fieldError(
        "REQUIRED",
        `${milestoneLabel} needs a due date. ${fix}`,
      );
    } else if (!dueDate) {
      fieldErrors[`${prefix}.dueDate`] = fieldError(
        "INVALID_DATE",
        `${milestoneLabel} due date is not a valid date. Pick a date from the calendar.`,
      );
    } else if (dueDateText < todayDate) {
      fieldErrors[`${prefix}.dueDate`] = fieldError(
        "DATE_IN_PAST",
        `${milestoneLabel} is due in the past (${formatDateOnly(dueDateText)}). Choose a date on or after today (${todayLabel}).`,
      );
    } else if (
      deliveryDeadline &&
      deliveryDeadlineText &&
      dueDateText > deliveryDeadlineText
    ) {
      const deadlineLabel = formatDateOnly(deliveryDeadlineText);

      fieldErrors[`${prefix}.dueDate`] = fieldError(
        "DATE_AFTER_DEADLINE",
        `${milestoneLabel} is due after the delivery deadline (${deadlineLabel}). Choose a date on or before ${deadlineLabel}.`,
      );
    }

    if (milestoneTitle && amountKobo !== null && dueDate) {
      milestones.push({
        title: milestoneTitle,
        amountKobo,
        dueDate,
      });
    }
  });

  if (
    totalAmountKobo !== null &&
    milestones.length === rawMilestones.length &&
    milestones.length > 0
  ) {
    const milestoneTotal = milestones.reduce(
      (total, milestone) => total + milestone.amountKobo,
      0,
    );

    if (milestoneTotal !== totalAmountKobo) {
      const difference = Math.abs(milestoneTotal - totalAmountKobo);
      const base = `Milestone amounts add up to ${formatCurrency(milestoneTotal)} but the order total is ${formatCurrency(totalAmountKobo)}.`;
      const message =
        milestoneTotal < totalAmountKobo
          ? `${base} Add ${formatCurrency(difference)} more across the milestones.`
          : `${base} Reduce the milestones by ${formatCurrency(difference)}.`;

      fieldErrors.milestones = fieldError(
        "MILESTONE_TOTAL_MISMATCH",
        message,
      );
    }
  }

  if (
    Object.keys(fieldErrors).length > 0 ||
    totalAmountKobo === null ||
    !deliveryDeadline
  ) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    value: {
      buyerId,
      title,
      description,
      quantity,
      totalAmountKobo,
      deliveryDeadline,
      acceptanceCriteria,
      cancellationTerms,
      refundTerms,
      milestones,
    },
  };
}
