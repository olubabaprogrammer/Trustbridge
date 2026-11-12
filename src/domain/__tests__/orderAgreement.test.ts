import { describe, expect, it } from "vitest";

import {
  parseNairaToKobo,
  truncateForMessage,
  validateOrderAgreementDraft,
  type OrderAgreementDraft,
} from "../orderAgreement";

const NOW = "2026-11-07T22:30:00.000Z";
const LAGOS = { now: NOW, timeZone: "Africa/Lagos" };

function validDraft(
  overrides: Partial<OrderAgreementDraft> = {},
): OrderAgreementDraft {
  return {
    buyerId: "usr_buyer_chiamaka",
    title: "Custom Aso-Ebi Set",
    description: "Three-piece navy lace set for a family wedding.",
    quantity: "1",
    totalPrice: "185000",
    deliveryDeadline: "2026-12-05",
    acceptanceCriteria: "All pieces fit and match the approved sample.",
    cancellationTerms: "Cancel before simulated funding.",
    refundTerms: "Unapproved milestones are refunded in simulation.",
    milestones: [
      { title: "Design", amount: "65000", dueDate: "2026-11-10" },
      { title: "Tailoring", amount: "80000", dueDate: "2026-11-24" },
      { title: "Finishing", amount: "40000", dueDate: "2026-12-05" },
    ],
    ...overrides,
  };
}

function errorsOf(
  input: unknown,
  options = LAGOS,
): Record<string, { code: string; message: string }> {
  const result = validateOrderAgreementDraft(input, options);

  if (result.ok) {
    throw new Error("Expected validation to fail.");
  }

  return result.fieldErrors;
}

describe("parseNairaToKobo", () => {
  it.each([
    ["185000", 18_500_000],
    ["18,500", 1_850_000],
    ["0.5", 50],
    ["1.25", 125],
    [" 2500 ", 250_000],
  ])("parses %s naira to kobo", (input, expected) => {
    expect(parseNairaToKobo(input)).toBe(expected);
  });

  it.each(["0", "-5", "abc", "1.555", "", " "])(
    "rejects invalid amount %s",
    (input) => {
      expect(parseNairaToKobo(input)).toBeNull();
    },
  );
});

describe("validateOrderAgreementDraft", () => {
  it("accepts a valid draft and converts money and dates", async () => {
    const result = validateOrderAgreementDraft(validDraft(), LAGOS);

    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    expect(result.value.totalAmountKobo).toBe(18_500_000);
    expect(result.value.quantity).toBe(1);
    expect(result.value.deliveryDeadline).toBe(
      "2026-12-05T23:59:59.999Z",
    );
    expect(result.value.milestones[0]).toEqual({
      title: "Design",
      amountKobo: 6_500_000,
      dueDate: "2026-11-10T23:59:59.999Z",
    });
  });

  it("trims text fields", async () => {
    const result = validateOrderAgreementDraft(
      validDraft({ title: "  Trimmed title  " }),
      LAGOS,
    );

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.value.title).toBe("Trimmed title");
    }
  });

  it("rejects a non-object body", async () => {
    expect(errorsOf(null).form).toEqual({
      code: "INVALID_FORM",
      message: "The form could not be read. Reload the page and try again.",
    });
  });

  it("reports every required field with its exact message", async () => {
    const errors = errorsOf({});

    expect(errors.buyerId).toEqual({
      code: "REQUIRED",
      message:
        "Buyer is required. Choose one of the demo buyers from the list.",
    });
    expect(errors.title).toEqual({
      code: "REQUIRED",
      message: "Order title is required. Enter a short name for the order.",
    });
    expect(errors.description).toEqual({
      code: "REQUIRED",
      message:
        "Item description is required. Describe the fabric, style and fit.",
    });
    expect(errors.quantity).toEqual({
      code: "REQUIRED",
      message: "Quantity is required. Enter a whole number of 1 or more.",
    });
    expect(errors.totalPrice).toEqual({
      code: "REQUIRED",
      message: "Total price is required. Enter the full order amount in ₦.",
    });
    expect(errors.deliveryDeadline).toEqual({
      code: "REQUIRED",
      message:
        "Delivery deadline is required. Pick a date on or after today (7 Nov 2026).",
    });
    expect(errors.acceptanceCriteria).toEqual({
      code: "REQUIRED",
      message:
        "Acceptance criteria are required. Describe what a correctly completed order looks like.",
    });
    expect(errors.cancellationTerms).toEqual({
      code: "REQUIRED",
      message:
        "Cancellation terms are required. Say when the buyer or seller may cancel.",
    });
    expect(errors.refundTerms).toEqual({
      code: "REQUIRED",
      message:
        "Refund terms are required. Say how refunds work if an order is cancelled or disputed.",
    });
    expect(errors.milestones).toEqual({
      code: "MILESTONE_REQUIRED",
      message:
        "At least one milestone is required. Choose “Add milestone” to add the first paid step.",
    });
  });

  it("reports exact messages for each empty milestone field", async () => {
    const errors = errorsOf(
      validDraft({
        milestones: [{ title: "", amount: "", dueDate: "" }],
      }),
    );

    expect(errors["milestones.0.title"]).toEqual({
      code: "REQUIRED",
      message: "Milestone 1 needs a name. Enter a short name.",
    });
    expect(errors["milestones.0.amount"]).toEqual({
      code: "REQUIRED",
      message:
        "Milestone 1 needs an amount. Enter how much this milestone is worth in ₦.",
    });
    expect(errors["milestones.0.dueDate"]).toEqual({
      code: "REQUIRED",
      message:
        "Milestone 1 needs a due date. Pick a date on or before the delivery deadline (5 Dec 2026).",
    });
  });

  it.each(["0", "-1", "abc", "1.5"])(
    "rejects quantity %s with the typed value",
    (quantity) => {
      const errors = errorsOf(validDraft({ quantity }));

      expect(errors.quantity).toEqual({
        code: "INVALID_QUANTITY",
        message: `Quantity must be a whole number of 1 or more. You entered “${truncateForMessage(quantity)}”.`,
      });
    },
  );

  it("cuts long echoed values to 30 characters plus an ellipsis", async () => {
    const quantity = "12345678901234567890123456789012345";
    const errors = errorsOf(validDraft({ quantity }));

    expect(errors.quantity.message).toContain(
      `You entered “${quantity.slice(0, 30)}…”.`,
    );
  });

  it("rejects an invalid total price with the typed value", async () => {
    const errors = errorsOf(validDraft({ totalPrice: "abc" }));

    expect(errors.totalPrice).toEqual({
      code: "INVALID_AMOUNT",
      message:
        "Total price must be more than ₦0. Enter a number in ₦. You entered “abc”.",
    });
  });

  it("rejects an invalid delivery date", async () => {
    const errors = errorsOf(
      validDraft({ deliveryDeadline: "2026-02-31" }),
    );

    expect(errors.deliveryDeadline).toEqual({
      code: "INVALID_DATE",
      message:
        "Delivery deadline is not a valid date. Pick a date from the calendar.",
    });
  });

  it("rejects a delivery deadline in the past", async () => {
    const errors = errorsOf(
      validDraft({ deliveryDeadline: "2026-11-06" }),
    );

    expect(errors.deliveryDeadline).toEqual({
      code: "DATE_IN_PAST",
      message:
        "Delivery deadline must be today or later. Choose a date on or after today (7 Nov 2026). You entered 6 Nov 2026.",
    });
  });

  it("allows a delivery deadline of today", async () => {
    const result = validateOrderAgreementDraft(
      validDraft({
        deliveryDeadline: "2026-11-07",
        milestones: [
          { title: "Design", amount: "185000", dueDate: "2026-11-07" },
        ],
      }),
      LAGOS,
    );

    expect(result.ok).toBe(true);
  });

  it("rejects a milestone due date in the past", async () => {
    const errors = errorsOf(
      validDraft({
        milestones: [
          { title: "Design", amount: "185000", dueDate: "2026-11-06" },
        ],
      }),
    );

    expect(errors["milestones.0.dueDate"]).toEqual({
      code: "DATE_IN_PAST",
      message:
        "Milestone 1 is due in the past (6 Nov 2026). Choose a date on or after today (7 Nov 2026).",
    });
  });

  it("allows a milestone due date of today", async () => {
    const result = validateOrderAgreementDraft(
      validDraft({
        deliveryDeadline: "2026-11-07",
        milestones: [
          { title: "Design", amount: "185000", dueDate: "2026-11-07" },
        ],
      }),
      LAGOS,
    );

    expect(result.ok).toBe(true);
  });

  it("rejects a milestone due after the delivery deadline", async () => {
    const errors = errorsOf(
      validDraft({
        deliveryDeadline: "2026-11-20",
        milestones: [
          { title: "Design", amount: "185000", dueDate: "2026-12-05" },
        ],
      }),
    );

    expect(errors["milestones.0.dueDate"]).toEqual({
      code: "DATE_AFTER_DEADLINE",
      message:
        "Milestone 1 is due after the delivery deadline (20 Nov 2026). Choose a date on or before 20 Nov 2026.",
    });
  });

  it("rejects an invalid milestone due date", async () => {
    const errors = errorsOf(
      validDraft({
        milestones: [
          { title: "Design", amount: "185000", dueDate: "2026-02-31" },
        ],
      }),
    );

    expect(errors["milestones.0.dueDate"]).toEqual({
      code: "INVALID_DATE",
      message:
        "Milestone 1 due date is not a valid date. Pick a date from the calendar.",
    });
  });

  it("rejects milestone amounts that do not add up to the total", async () => {
    const errors = errorsOf(
      validDraft({
        totalPrice: "300000",
        milestones: [
          { title: "Design", amount: "100000", dueDate: "2026-11-10" },
          { title: "Tailoring", amount: "150000", dueDate: "2026-11-24" },
        ],
      }),
    );

    expect(errors.milestones).toEqual({
      code: "MILESTONE_TOTAL_MISMATCH",
      message:
        "Milestone amounts add up to ₦250,000 but the order total is ₦300,000. Add ₦50,000 more across the milestones.",
    });
  });

  it("reports the over-total difference when milestones exceed the total", async () => {
    const errors = errorsOf(
      validDraft({
        totalPrice: "200000",
        milestones: [
          { title: "Design", amount: "100000", dueDate: "2026-11-10" },
          { title: "Tailoring", amount: "150000", dueDate: "2026-11-24" },
        ],
      }),
    );

    expect(errors.milestones.message).toBe(
      "Milestone amounts add up to ₦250,000 but the order total is ₦200,000. Reduce the milestones by ₦50,000.",
    );
  });

  it("uses the user's local date just before Lagos midnight", async () => {
    const options = {
      now: "2026-11-07T22:30:00.000Z",
      timeZone: "Africa/Lagos",
    };
    const errors = errorsOf(
      validDraft({
        deliveryDeadline: "2026-11-06",
        milestones: [
          { title: "Design", amount: "185000", dueDate: "2026-11-06" },
        ],
      }),
      options,
    );

    expect(errors.deliveryDeadline.message).toContain(
      "today or later. Choose a date on or after today (7 Nov 2026)",
    );
    expect(errors["milestones.0.dueDate"].message).toContain(
      "Choose a date on or after today (7 Nov 2026)",
    );
  });

  it("uses the user's local date just after Lagos midnight", async () => {
    const options = {
      now: "2026-11-07T23:30:00.000Z",
      timeZone: "Africa/Lagos",
    };
    const errors = errorsOf(
      validDraft({
        deliveryDeadline: "2026-11-07",
        milestones: [
          { title: "Design", amount: "185000", dueDate: "2026-11-07" },
        ],
      }),
      options,
    );

    expect(errors.deliveryDeadline.message).toContain(
      "Choose a date on or after today (8 Nov 2026)",
    );
    expect(errors["milestones.0.dueDate"].message).toContain(
      "Choose a date on or after today (8 Nov 2026)",
    );
  });
});
