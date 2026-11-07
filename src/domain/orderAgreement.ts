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

export type OrderAgreementValidationResult =
  | { ok: true; value: ValidatedOrderAgreement }
  | { ok: false; fieldErrors: Record<string, string> };

const NAIRA_PATTERN = /^\d+(\.\d{1,2})?$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const QUANTITY_PATTERN = /^\d+$/;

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
  now: string = new Date().toISOString(),
): OrderAgreementValidationResult {
  const record = readRecord(input);

  if (!record) {
    return {
      ok: false,
      fieldErrors: { form: "Invalid agreement data." },
    };
  }

  const fieldErrors: Record<string, string> = {};
  const nowTime = Date.parse(now);

  const buyerId = readString(record, "buyerId");
  if (!buyerId) {
    fieldErrors.buyerId = "Choose a buyer.";
  }

  const title = readString(record, "title");
  if (!title) {
    fieldErrors.title = "Enter a title.";
  }

  const description = readString(record, "description");
  if (!description) {
    fieldErrors.description = "Describe the item.";
  }

  const quantityText = readString(record, "quantity");
  const quantity = Number(quantityText);
  if (
    !QUANTITY_PATTERN.test(quantityText) ||
    !Number.isSafeInteger(quantity) ||
    quantity <= 0
  ) {
    fieldErrors.quantity = "Enter a quantity greater than zero.";
  }

  const totalPriceText = readString(record, "totalPrice");
  const totalAmountKobo = totalPriceText
    ? parseNairaToKobo(totalPriceText)
    : null;
  if (!totalPriceText) {
    fieldErrors.totalPrice = "Enter a total price.";
  } else if (totalAmountKobo === null) {
    fieldErrors.totalPrice = "Enter a total price greater than zero.";
  }

  const deliveryDeadlineText = readString(record, "deliveryDeadline");
  const deliveryDeadline = deliveryDeadlineText
    ? toEndOfDayIso(deliveryDeadlineText)
    : null;
  if (!deliveryDeadlineText) {
    fieldErrors.deliveryDeadline = "Choose a delivery deadline.";
  } else if (!deliveryDeadline) {
    fieldErrors.deliveryDeadline = "Enter a valid delivery deadline.";
  } else if (Date.parse(deliveryDeadline) <= nowTime) {
    fieldErrors.deliveryDeadline = "Delivery deadline must be in the future.";
  }

  const acceptanceCriteria = readString(record, "acceptanceCriteria");
  if (!acceptanceCriteria) {
    fieldErrors.acceptanceCriteria =
      "Explain what a correctly completed order looks like.";
  }

  const cancellationTerms = readString(record, "cancellationTerms");
  if (!cancellationTerms) {
    fieldErrors.cancellationTerms = "Add your cancellation terms.";
  }

  const refundTerms = readString(record, "refundTerms");
  if (!refundTerms) {
    fieldErrors.refundTerms = "Add your refund terms.";
  }

  const rawMilestones = Array.isArray(record.milestones)
    ? record.milestones
    : [];
  const milestones: ValidatedMilestone[] = [];

  if (rawMilestones.length === 0) {
    fieldErrors.milestones = "Add at least one milestone.";
  }

  rawMilestones.forEach((rawMilestone, index) => {
    const milestone = readRecord(rawMilestone);
    const prefix = `milestones.${index}`;

    if (!milestone) {
      fieldErrors[prefix] = "Invalid milestone.";
      return;
    }

    const milestoneTitle = readString(milestone, "title");
    if (!milestoneTitle) {
      fieldErrors[`${prefix}.title`] = "Enter a milestone name.";
    }

    const amountText = readString(milestone, "amount");
    const amountKobo = amountText ? parseNairaToKobo(amountText) : null;
    if (!amountText) {
      fieldErrors[`${prefix}.amount`] = "Enter a milestone amount.";
    } else if (amountKobo === null) {
      fieldErrors[`${prefix}.amount`] =
        "Enter a milestone amount greater than zero.";
    }

    const dueDateText = readString(milestone, "dueDate");
    const dueDate = dueDateText ? toEndOfDayIso(dueDateText) : null;
    if (!dueDateText) {
      fieldErrors[`${prefix}.dueDate`] = "Choose a milestone due date.";
    } else if (!dueDate) {
      fieldErrors[`${prefix}.dueDate`] = "Enter a valid milestone due date.";
    } else if (Date.parse(dueDate) <= nowTime) {
      fieldErrors[`${prefix}.dueDate`] =
        "Milestone due date must be in the future.";
    } else if (deliveryDeadline && dueDate > deliveryDeadline) {
      fieldErrors[`${prefix}.dueDate`] =
        "Milestone due date must be on or before the delivery deadline.";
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
      fieldErrors.milestones =
        "Milestone amounts must add up to the total price.";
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
