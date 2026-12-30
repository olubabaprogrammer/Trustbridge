"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "@/api/client";
import { createOrder, updateOrder } from "@/api/orders";
import { getDemoUsers } from "@/api/users";
import { useOptionalCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonStyles } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  parseNairaToKobo,
  validateOrderAgreementDraft,
  type MilestoneDraft,
  type OrderAgreementDraft,
  type OrderAgreementFieldErrors,
} from "@/domain/orderAgreement";
import {
  formatDateOnly,
  getDateOnlyInTimeZone,
  getUserTimeZone,
} from "@/lib/dateOnly";
import { formatCurrency } from "@/lib/format";
import type { Inquiry, Order, User } from "@/types";

type OrderAgreementFormProps = {
  mode: "create" | "edit";
  order?: Order;
  /** Prefills a new order and links it to the conversation. */
  inquiry?: Inquiry;
};

type BuyersState = "loading" | "ready" | "error";

function emptyMilestone(): MilestoneDraft {
  return { title: "", amount: "", dueDate: "" };
}

function koboToNaira(amountKobo: number): string {
  return (amountKobo / 100).toString();
}

function toDateInput(isoDate: string | null | undefined): string {
  return isoDate ? isoDate.slice(0, 10) : "";
}

function fieldAnchorId(key: string): string | null {
  if (key === "milestones") {
    return "milestones";
  }

  if (key === "form") {
    return null;
  }

  const milestone = /^milestones\.(\d+)\.(title|amount|dueDate)$/.exec(key);

  if (milestone) {
    return `milestone-${milestone[1]}-${milestone[2]}`;
  }

  return key;
}

function initialDraft(order?: Order): OrderAgreementDraft {
  const agreement = order?.agreement;

  return {
    buyerId: order?.buyerId ?? "",
    title: order?.title ?? "",
    description: order?.description ?? "",
    quantity: order ? String(order.quantity) : "1",
    totalPrice: order ? koboToNaira(order.totalAmountKobo) : "",
    deliveryDeadline: toDateInput(agreement?.deliveryDeadline),
    acceptanceCriteria: agreement?.acceptanceCriteria ?? "",
    cancellationTerms: agreement?.cancellationTerms ?? "",
    refundTerms: agreement?.refundTerms ?? "",
    milestones:
      agreement && agreement.milestones.length > 0
        ? agreement.milestones.map((milestone) => ({
            title: milestone.title,
            amount: koboToNaira(milestone.amountKobo),
            dueDate: toDateInput(milestone.dueDate),
          }))
        : [emptyMilestone()],
  };
}

export function OrderAgreementForm({
  mode,
  order,
  inquiry,
}: OrderAgreementFormProps) {
  const router = useRouter();
  const currentUser = useOptionalCurrentUser();
  const isRealSeller = currentUser?.user?.realm === "real";
  const [buyerEmail, setBuyerEmail] = useState("");
  const [draft, setDraft] = useState<OrderAgreementDraft>(() => {
    const base = initialDraft(order);

    if (mode !== "create" || !inquiry) {
      return base;
    }

    const amount = inquiry.targetBudgetKobo
      ? koboToNaira(inquiry.targetBudgetKobo)
      : "";

    return {
      ...base,
      buyerId: inquiry.buyerId,
      title: inquiry.itemTitle,
      description: inquiry.description,
      totalPrice: amount,
      milestones: amount
        ? [{ title: "Complete order", amount, dueDate: "" }]
        : base.milestones,
    };
  });
  const [fieldErrors, setFieldErrors] =
    useState<OrderAgreementFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [buyers, setBuyers] = useState<User[]>([]);
  const [buyersState, setBuyersState] = useState<BuyersState>("loading");
  const [buyersError, setBuyersError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (isRealSeller || inquiry) {
      return () => {
        cancelled = true;
      };
    }

    getDemoUsers()
      .then((users) => {
        if (cancelled) {
          return;
        }

        setBuyers(users.filter((user) => user.role === "buyer"));
        setBuyersState("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        setBuyersError(
          error instanceof Error
            ? error.message
            : "The demo buyers could not be loaded. Check your connection and reload the page.",
        );
        setBuyersState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [isRealSeller, inquiry]);

  function clearFieldError(key: string) {
    setFieldErrors((current) => {
      if (!(key in current)) {
        return current;
      }

      const next = { ...current };
      delete next[key];

      return next;
    });
  }

  function clearMilestoneErrors() {
    setFieldErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([key]) => !key.startsWith("milestones"),
        ),
      ),
    );
  }

  function updateField<K extends keyof OrderAgreementDraft>(
    key: K,
    value: OrderAgreementDraft[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    clearFieldError(key);
  }

  function updateMilestone(
    index: number,
    key: keyof MilestoneDraft,
    value: string,
  ) {
    setDraft((current) => ({
      ...current,
      milestones: current.milestones.map((milestone, milestoneIndex) =>
        milestoneIndex === index
          ? { ...milestone, [key]: value }
          : milestone,
      ),
    }));
    clearFieldError(`milestones.${index}.${key}`);
    clearFieldError("milestones");
  }

  function addMilestone() {
    setDraft((current) => ({
      ...current,
      milestones: [...current.milestones, emptyMilestone()],
    }));
    clearMilestoneErrors();
  }

  function removeMilestone(index: number) {
    setDraft((current) => ({
      ...current,
      milestones: current.milestones.filter(
        (_, milestoneIndex) => milestoneIndex !== index,
      ),
    }));
    clearMilestoneErrors();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (mode === "edit" && !order) {
      setFormError(
        "This draft could not be loaded. Return to the orders list and open the draft again.",
      );
      return;
    }

    if (isRealSeller && !inquiry && buyerEmail.trim().length === 0) {
      setFieldErrors({
        ...fieldErrors,
        buyerEmail: {
          code: "REQUIRED",
          message: "Buyer email is required. Enter the real buyer's email.",
        },
      });
      return;
    }

    const timeZone = getUserTimeZone();
    const payload = {
      ...draft,
      buyerId:
        isRealSeller && !inquiry ? "buyer-by-email" : draft.buyerId,
      buyerEmail:
        isRealSeller && !inquiry ? buyerEmail.trim() : undefined,
      inquiryId: inquiry?.id,
      timeZone,
    };
    const validation = validateOrderAgreementDraft(payload, { timeZone });

    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setFormError(null);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const saved =
        mode === "edit" && order
          ? await updateOrder(order.id, payload)
          : await createOrder(payload);

      router.push(`/orders/${saved.id}`);
      router.refresh();
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          router.replace("/login");
          return;
        }

        if (error.fieldErrors) {
          setFieldErrors(error.fieldErrors);
          setFormError(null);
          return;
        }

        setFormError(error.message);
        return;
      }

      setFormError(
        "The form could not be saved. Try again; if it keeps failing, reload the page.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const totalKobo = parseNairaToKobo(draft.totalPrice);
  const milestoneSumKobo = draft.milestones.reduce(
    (total, milestone) =>
      total + (parseNairaToKobo(milestone.amount) ?? 0),
    0,
  );
  const milestoneTotalMatches =
    totalKobo !== null && milestoneSumKobo === totalKobo;
  const cancelHref = mode === "edit" && order ? `/orders/${order.id}` : "/orders";
  const timeZone = getUserTimeZone();
  const todayLabel = formatDateOnly(
    getDateOnlyInTimeZone(new Date(), timeZone),
  );
  const errorEntries = Object.entries(fieldErrors);
  const errorCount = errorEntries.length;
  const deliveryDeadlineLabel = draft.deliveryDeadline
    ? formatDateOnly(draft.deliveryDeadline)
    : null;
  const milestoneDueHint = deliveryDeadlineLabel
    ? `Must be on or before the delivery deadline (${deliveryDeadlineLabel}).`
    : `Must be today or later; choose the delivery deadline first (today is ${todayLabel}).`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {errorCount > 0 ? (
        <Card
          className="space-y-3 border-danger-600/30"
          role="alert"
          aria-labelledby="form-error-summary"
        >
          <p
            id="form-error-summary"
            className="text-sm font-medium text-danger-700"
          >
            Fix {errorCount} {errorCount === 1 ? "field" : "fields"} before
            saving.
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-danger-700">
            {errorEntries.map(([key, error]) => {
              const anchor = fieldAnchorId(key);

              return (
                <li key={key}>
                  {anchor ? (
                    <a href={`#${anchor}`} className="underline">
                      {error.message}
                    </a>
                  ) : (
                    error.message
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {formError ? <Alert variant="error">{formError}</Alert> : null}

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-medium text-ink-900">
            Buyer and item
          </h2>
          <Badge variant="warning">Simulated payment, no real money</Badge>
        </div>

        {inquiry ? (
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
              Buyer
            </p>
            <p className="mt-1 text-sm font-medium text-ink-900">
              {inquiry.buyer?.fullName ?? "Buyer"}
            </p>
            <p className="mt-1 text-xs text-ink-600">
              From their inquiry. The order will be linked to it.
            </p>
          </div>
        ) : isRealSeller ? (
          <Input
            id="buyerEmail"
            label="Buyer email"
            type="email"
            value={buyerEmail}
            onChange={(event) => {
              setBuyerEmail(event.target.value);
              clearFieldError("buyerEmail");
            }}
            error={fieldErrors.buyerEmail?.message}
            hint="The buyer must already have a real TrustBridge account."
          />
        ) : (
          <Select
            id="buyerId"
            label="Buyer"
            value={draft.buyerId}
            onChange={(event) => updateField("buyerId", event.target.value)}
            error={fieldErrors.buyerId?.message}
            hint={
              buyersState === "loading"
                ? "Loading demo buyers…"
                : "Choose one of the demo buyers."
            }
            disabled={buyersState !== "ready"}
          >
            <option value="">Choose a demo buyer</option>
            {buyers.map((buyer) => (
              <option key={buyer.id} value={buyer.id}>
                {buyer.fullName}
              </option>
            ))}
          </Select>
        )}

        {!isRealSeller && !inquiry && buyersState === "error" ? (
          <Alert variant="error">
            {buyersError ??
              "The demo buyers could not be loaded. Check your connection and reload the page."}
          </Alert>
        ) : null}

        <Input
          id="title"
          label="Title"
          value={draft.title}
          onChange={(event) => updateField("title", event.target.value)}
          error={fieldErrors.title?.message}
          placeholder="Custom Aso-Ebi Set"
        />

        <Textarea
          id="description"
          label="Item description"
          value={draft.description}
          onChange={(event) =>
            updateField("description", event.target.value)
          }
          error={fieldErrors.description?.message}
          placeholder="Describe the fabric, style and anything the buyer should know."
        />

        <Input
          id="quantity"
          label="Quantity"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={draft.quantity}
          onChange={(event) => updateField("quantity", event.target.value)}
          error={fieldErrors.quantity?.message}
        />
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-medium text-ink-900">
          Price and deadline
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="totalPrice"
            label="Total price (₦)"
            inputMode="decimal"
            value={draft.totalPrice}
            onChange={(event) =>
              updateField("totalPrice", event.target.value)
            }
            error={fieldErrors.totalPrice?.message}
            placeholder="185000"
            hint="Naira only. Commas are allowed (for example ₦300,000)."
          />

          <Input
            id="deliveryDeadline"
            label="Delivery deadline"
            type="date"
            value={draft.deliveryDeadline}
            onChange={(event) =>
              updateField("deliveryDeadline", event.target.value)
            }
            error={fieldErrors.deliveryDeadline?.message}
            hint={`Must be today or later (today is ${todayLabel}).`}
          />
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-medium text-ink-900">Terms</h2>

        <Textarea
          id="acceptanceCriteria"
          label="Acceptance criteria"
          value={draft.acceptanceCriteria}
          onChange={(event) =>
            updateField("acceptanceCriteria", event.target.value)
          }
          error={fieldErrors.acceptanceCriteria?.message}
          placeholder="What does a correctly completed order look like?"
        />

        <Textarea
          id="cancellationTerms"
          label="Cancellation terms"
          value={draft.cancellationTerms}
          onChange={(event) =>
            updateField("cancellationTerms", event.target.value)
          }
          error={fieldErrors.cancellationTerms?.message}
          placeholder="When can the buyer or seller cancel?"
        />

        <Textarea
          id="refundTerms"
          label="Refund terms"
          value={draft.refundTerms}
          onChange={(event) =>
            updateField("refundTerms", event.target.value)
          }
          error={fieldErrors.refundTerms?.message}
          placeholder="How are simulated refunds handled?"
        />
      </Card>

      <Card id="milestones" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-medium text-ink-900">Milestones</h2>
          <Badge variant="neutral">{draft.milestones.length}</Badge>
        </div>

        {fieldErrors.milestones ? (
          <Alert variant="error">{fieldErrors.milestones.message}</Alert>
        ) : null}

        {draft.milestones.map((milestone, index) => (
          <div
            key={index}
            className="space-y-4 border-t border-line pt-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-ink-900">
                Milestone {index + 1}
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => removeMilestone(index)}
                disabled={draft.milestones.length === 1}
              >
                Remove
              </Button>
            </div>

            <Input
              id={`milestone-${index}-title`}
              label="Name"
              value={milestone.title}
              onChange={(event) =>
                updateMilestone(index, "title", event.target.value)
              }
              error={fieldErrors[`milestones.${index}.title`]?.message}
              placeholder="Design and fabric sourcing"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id={`milestone-${index}-amount`}
                label="Amount (₦)"
                inputMode="decimal"
                value={milestone.amount}
                onChange={(event) =>
                  updateMilestone(index, "amount", event.target.value)
                }
                error={fieldErrors[`milestones.${index}.amount`]?.message}
                placeholder="65000"
                hint="Naira only. Commas are allowed (for example ₦65,000)."
              />

              <Input
                id={`milestone-${index}-dueDate`}
                label="Due date"
                type="date"
                value={milestone.dueDate}
                onChange={(event) =>
                  updateMilestone(index, "dueDate", event.target.value)
                }
                error={fieldErrors[`milestones.${index}.dueDate`]?.message}
                hint={milestoneDueHint}
              />
            </div>
          </div>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" size="sm" onClick={addMilestone}>
            Add milestone
          </Button>

          {totalKobo !== null ? (
            <p
              role="status"
              aria-live="polite"
              className={
                milestoneTotalMatches
                  ? "text-xs text-ink-600"
                  : "text-xs font-medium text-warning-700"
              }
            >
              Milestones total {formatCurrency(milestoneSumKobo)} of{" "}
              {formatCurrency(totalKobo)}.
            </p>
          ) : null}
        </div>

        <p className="border-t border-line pt-3 text-xs leading-5 text-ink-600">
          Milestone amounts must add up to the total price. The draft stays
          editable until you send it to the buyer.
        </p>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={submitting}>
          {submitting
            ? "Saving…"
            : mode === "create"
              ? "Create draft"
              : "Save changes"}
        </Button>
        <Link
          href={cancelHref}
          className={buttonStyles({ variant: "outline" })}
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
