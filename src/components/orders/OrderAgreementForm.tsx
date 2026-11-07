"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "@/api/client";
import { createOrder, updateOrder } from "@/api/orders";
import { getUsers } from "@/api/users";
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
} from "@/domain/orderAgreement";
import { formatCurrency } from "@/lib/format";
import type { Order, User } from "@/types";

type OrderAgreementFormProps = {
  mode: "create" | "edit";
  order?: Order;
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
}: OrderAgreementFormProps) {
  const router = useRouter();
  const [draft, setDraft] = useState<OrderAgreementDraft>(() =>
    initialDraft(order),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [buyers, setBuyers] = useState<User[]>([]);
  const [buyersState, setBuyersState] = useState<BuyersState>("loading");
  const [buyersError, setBuyersError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getUsers()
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
            : "Could not load the demo buyers.",
        );
        setBuyersState("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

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
      setFormError("This draft could not be loaded. Go back and try again.");
      return;
    }

    const validation = validateOrderAgreementDraft(draft);

    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      setFormError("Please fix the highlighted fields.");
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const saved =
        mode === "edit" && order
          ? await updateOrder(order.id, draft)
          : await createOrder(draft);

      router.push(`/orders/${saved.id}`);
      router.refresh();
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          router.replace("/demo-login");
          return;
        }

        setFormError(error.message);

        if (error.fieldErrors) {
          setFieldErrors(error.fieldErrors);
        }

        return;
      }

      setFormError("Something went wrong. Please try again.");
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

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError ? <Alert variant="error">{formError}</Alert> : null}

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-ink-900">
            Buyer and item
          </h2>
          <Badge variant="warning">Simulated payment, no real money</Badge>
        </div>

        <Select
          label="Buyer"
          value={draft.buyerId}
          onChange={(event) => updateField("buyerId", event.target.value)}
          error={fieldErrors.buyerId}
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

        {buyersState === "error" ? (
          <Alert variant="error">
            {buyersError ?? "Could not load the demo buyers."}
          </Alert>
        ) : null}

        <Input
          label="Title"
          value={draft.title}
          onChange={(event) => updateField("title", event.target.value)}
          error={fieldErrors.title}
          placeholder="Custom Aso-Ebi Set"
        />

        <Textarea
          label="Item description"
          value={draft.description}
          onChange={(event) =>
            updateField("description", event.target.value)
          }
          error={fieldErrors.description}
          placeholder="Describe the fabric, style and anything the buyer should know."
        />

        <Input
          label="Quantity"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={draft.quantity}
          onChange={(event) => updateField("quantity", event.target.value)}
          error={fieldErrors.quantity}
        />
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-ink-900">
          Price and deadline
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Total price (₦)"
            inputMode="decimal"
            value={draft.totalPrice}
            onChange={(event) =>
              updateField("totalPrice", event.target.value)
            }
            error={fieldErrors.totalPrice}
            placeholder="185000"
            hint="Naira only. Commas are allowed."
          />

          <Input
            label="Delivery deadline"
            type="date"
            value={draft.deliveryDeadline}
            onChange={(event) =>
              updateField("deliveryDeadline", event.target.value)
            }
            error={fieldErrors.deliveryDeadline}
          />
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-lg font-semibold text-ink-900">Terms</h2>

        <Textarea
          label="Acceptance criteria"
          value={draft.acceptanceCriteria}
          onChange={(event) =>
            updateField("acceptanceCriteria", event.target.value)
          }
          error={fieldErrors.acceptanceCriteria}
          placeholder="What does a correctly completed order look like?"
        />

        <Textarea
          label="Cancellation terms"
          value={draft.cancellationTerms}
          onChange={(event) =>
            updateField("cancellationTerms", event.target.value)
          }
          error={fieldErrors.cancellationTerms}
          placeholder="When can the buyer or seller cancel?"
        />

        <Textarea
          label="Refund terms"
          value={draft.refundTerms}
          onChange={(event) =>
            updateField("refundTerms", event.target.value)
          }
          error={fieldErrors.refundTerms}
          placeholder="How are simulated refunds handled?"
        />
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink-900">Milestones</h2>
          <Badge variant="neutral">{draft.milestones.length}</Badge>
        </div>

        {fieldErrors.milestones ? (
          <Alert variant="error">{fieldErrors.milestones}</Alert>
        ) : null}

        {draft.milestones.map((milestone, index) => (
          <div
            key={index}
            className="space-y-3 rounded-lg border border-line p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink-900">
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
              label="Name"
              value={milestone.title}
              onChange={(event) =>
                updateMilestone(index, "title", event.target.value)
              }
              error={fieldErrors[`milestones.${index}.title`]}
              placeholder="Design and fabric sourcing"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Amount (₦)"
                inputMode="decimal"
                value={milestone.amount}
                onChange={(event) =>
                  updateMilestone(index, "amount", event.target.value)
                }
                error={fieldErrors[`milestones.${index}.amount`]}
                placeholder="65000"
              />

              <Input
                label="Due date"
                type="date"
                value={milestone.dueDate}
                onChange={(event) =>
                  updateMilestone(index, "dueDate", event.target.value)
                }
                error={fieldErrors[`milestones.${index}.dueDate`]}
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
              className={
                milestoneTotalMatches
                  ? "text-xs text-ink-500"
                  : "text-xs font-medium text-warning-700"
              }
            >
              Milestones total {formatCurrency(milestoneSumKobo)} of{" "}
              {formatCurrency(totalKobo)}.
            </p>
          ) : null}
        </div>

        <p className="border-t border-line pt-3 text-xs leading-5 text-ink-500">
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
