import { describe, expect, it } from "vitest";

import {
  parseNairaToKobo,
  validateOrderAgreementDraft,
  type OrderAgreementDraft,
} from "../orderAgreement";

const NOW = "2026-11-06T12:00:00.000Z";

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
  it("accepts a valid draft and converts money and dates", () => {
    const result = validateOrderAgreementDraft(validDraft(), NOW);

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
    expect(result.value.title).toBe("Custom Aso-Ebi Set");
  });

  it("trims text fields", () => {
    const result = validateOrderAgreementDraft(
      validDraft({ title: "  Trimmed title  " }),
      NOW,
    );

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.value.title).toBe("Trimmed title");
    }
  });

  it("rejects a non-object body", () => {
    const result = validateOrderAgreementDraft(null, NOW);

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.fieldErrors.form).toBeDefined();
    }
  });

  it("reports every required field", () => {
    const result = validateOrderAgreementDraft({}, NOW);

    expect(result.ok).toBe(false);

    if (result.ok) {
      return;
    }

    expect(result.fieldErrors.buyerId).toBeDefined();
    expect(result.fieldErrors.title).toBeDefined();
    expect(result.fieldErrors.description).toBeDefined();
    expect(result.fieldErrors.quantity).toBeDefined();
    expect(result.fieldErrors.totalPrice).toBeDefined();
    expect(result.fieldErrors.deliveryDeadline).toBeDefined();
    expect(result.fieldErrors.acceptanceCriteria).toBeDefined();
    expect(result.fieldErrors.cancellationTerms).toBeDefined();
    expect(result.fieldErrors.refundTerms).toBeDefined();
    expect(result.fieldErrors.milestones).toBe("Add at least one milestone.");
  });

  it.each(["0", "-1", "abc", "1.5"])(
    "rejects quantity %s",
    (quantity) => {
      const result = validateOrderAgreementDraft(
        validDraft({ quantity }),
        NOW,
      );

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.fieldErrors.quantity).toBeDefined();
      }
    },
  );

  it.each(["0", "-100", "abc"])(
    "rejects total price %s",
    (totalPrice) => {
      const result = validateOrderAgreementDraft(
        validDraft({ totalPrice }),
        NOW,
      );

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.fieldErrors.totalPrice).toBeDefined();
      }
    },
  );

  it("rejects a delivery deadline in the past", () => {
    const result = validateOrderAgreementDraft(
      validDraft({ deliveryDeadline: "2026-11-01" }),
      NOW,
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.fieldErrors.deliveryDeadline).toContain("future");
    }
  });

  it("rejects an invalid calendar date", () => {
    const result = validateOrderAgreementDraft(
      validDraft({ deliveryDeadline: "2026-02-31" }),
      NOW,
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.fieldErrors.deliveryDeadline).toContain("valid");
    }
  });

  it("rejects a milestone due date in the past", () => {
    const result = validateOrderAgreementDraft(
      validDraft({
        milestones: [
          { title: "Design", amount: "185000", dueDate: "2026-11-01" },
        ],
      }),
      NOW,
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.fieldErrors["milestones.0.dueDate"]).toContain("future");
    }
  });

  it("rejects a milestone due after the delivery deadline", () => {
    const result = validateOrderAgreementDraft(
      validDraft({
        deliveryDeadline: "2026-11-20",
        milestones: [
          { title: "Design", amount: "185000", dueDate: "2026-12-05" },
        ],
      }),
      NOW,
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.fieldErrors["milestones.0.dueDate"]).toContain(
        "on or before",
      );
    }
  });

  it("rejects a milestone amount of zero", () => {
    const result = validateOrderAgreementDraft(
      validDraft({
        milestones: [
          { title: "Design", amount: "0", dueDate: "2026-11-10" },
          { title: "Tailoring", amount: "185000", dueDate: "2026-11-24" },
        ],
      }),
      NOW,
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.fieldErrors["milestones.0.amount"]).toBeDefined();
    }
  });

  it("rejects a missing milestone name", () => {
    const result = validateOrderAgreementDraft(
      validDraft({
        milestones: [
          { title: "  ", amount: "185000", dueDate: "2026-11-10" },
        ],
      }),
      NOW,
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.fieldErrors["milestones.0.title"]).toBeDefined();
    }
  });

  it("rejects milestone amounts that do not add up to the total", () => {
    const result = validateOrderAgreementDraft(
      validDraft({
        milestones: [
          { title: "Design", amount: "65000", dueDate: "2026-11-10" },
          { title: "Tailoring", amount: "70000", dueDate: "2026-11-24" },
          { title: "Finishing", amount: "40000", dueDate: "2026-12-05" },
        ],
      }),
      NOW,
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.fieldErrors.milestones).toContain("add up");
    }
  });

  it("rejects an empty milestone list", () => {
    const result = validateOrderAgreementDraft(
      validDraft({ milestones: [] }),
      NOW,
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.fieldErrors.milestones).toBe("Add at least one milestone.");
    }
  });
});
