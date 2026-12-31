"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "@/api/client";
import { createOrder, updateOrder } from "@/api/orders";
import { getDemoUsers } from "@/api/users";
import { useOptionalCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import {
  ActionLabel,
  Button,
  actionStyles,
  buttonStyles,
} from "@/components/ui/Button";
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

/** Heading and help on the page background, fields on one white panel. */
function FormSection({
  id,
  title,
  help,
  children,
}: {
  id?: string;
  title: string;
  help: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="grid scroll-mt-28 gap-x-16 gap-y-6 border-t border-line pt-6 lg:grid-cols-12 lg:pt-8"
    >
      <div className="space-y-1.5 lg:col-span-4">
        <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
          {title}
        </h2>
        <div className="max-w-sm space-y-2 text-pretty text-base leading-6 text-ink-600">{help}</div>
      </div>
      <div className="min-w-0 max-w-3xl space-y-5 lg:col-span-8">{children}</div>
    </section>
  );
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
          error instanceof ApiError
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
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-10 [&_input]:scroll-mb-40 [&_input]:scroll-mt-32 [&_select]:scroll-mb-40 [&_select]:scroll-mt-32 [&_textarea]:scroll-mb-40 [&_textarea]:scroll-mt-32"
    >
      {errorCount > 0 ? (
        <Card
          className="space-y-3 border-danger-600! bg-danger-50!"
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
          <ul className="list-disc pl-5 text-sm text-danger-700">
            {errorEntries.map(([key, error]) => {
              const anchor = fieldAnchorId(key);

              return (
                <li key={key}>
                  {anchor ? (
                    <a href={`#${anchor}`} className="block py-3 underline sm:py-1">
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

      <FormSection
        title="Buyer and item"
        help={
          <>
            <p>Who the order is for and what you will make.</p>
            <p>Simulated payment, no real money.</p>
          </>
        }
      >
        {inquiry ? (
          <div>
            <p className="text-sm font-medium text-ink-900">
              Buyer
            </p>
            <p className="mt-1 text-base text-ink-900">
              {inquiry.buyer?.fullName ?? "Buyer"}
            </p>
            <p className="mt-1 text-sm text-ink-600">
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
      </FormSection>

      <FormSection
        title="Price and deadline"
        help={<p>The full amount, and the last day you can deliver.</p>}
      >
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
      </FormSection>

      <FormSection
        title="Terms"
        help={<p>Both sides rely on these if something goes wrong.</p>}
      >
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
      </FormSection>

      <FormSection
        id="milestones"
        title="Milestones"
        help={
          <p>
            Milestone amounts must add up to the total price. The draft stays
            editable until you send it to the buyer.
          </p>
        }
      >
        {fieldErrors.milestones ? (
          <Alert variant="error">{fieldErrors.milestones.message}</Alert>
        ) : null}

        {draft.milestones.map((milestone, index) => (
          <div
            key={index}
            className="space-y-4 border-t border-line pt-5 first:border-t-0 first:pt-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-medium tracking-[-0.02em] text-ink-900">
                Milestone {index + 1}
              </h3>
              <Button
                variant="ghost"
                size="lg"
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

        <div className="border-t border-line pt-5">
          <Button variant="outline" onClick={addMilestone}>
            Add milestone
          </Button>
        </div>
      </FormSection>

      {/* Stays in view so the milestone total is never out of sight. */}
      <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-[28px] border border-field bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:pl-6">
        {totalKobo !== null ? (
          <p
            role="status"
            aria-live="polite"
            className={
              milestoneTotalMatches
                ? "text-sm text-ink-600 tabular-nums"
                : "text-sm font-medium text-warning-700 tabular-nums"
            }
          >
            Milestones total {formatCurrency(milestoneSumKobo)} of{" "}
            {formatCurrency(totalKobo)}.
          </p>
        ) : (
          <p className="text-sm text-ink-600">
            Enter a total price to check your milestones against it.
          </p>
        )}
        <div className="flex shrink-0 items-center gap-3 max-[359px]:flex-wrap">
          <Link
            href={cancelHref}
            className={buttonStyles({ variant: "outline", size: "lg" })}
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className={actionStyles("flex-1 sm:flex-none")}
          >
            <ActionLabel>
              {submitting
                ? "Saving…"
                : mode === "create"
                  ? "Create draft"
                  : "Save changes"}
            </ActionLabel>
          </button>
        </div>
      </div>
    </form>
  );
}
