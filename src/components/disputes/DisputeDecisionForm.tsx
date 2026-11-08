"use client";

import { useState } from "react";
import {
  decideDispute,
  type DisputeDecisionAction,
} from "@/api/disputes";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { formatCurrency } from "@/lib/format";
import type { Dispute, Order } from "@/types";

function toKobo(value: string): number | null {
  if (value.trim().length === 0) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return Math.round(parsed * 100);
}

export function DisputeDecisionForm({
  dispute,
  order,
  heldKobo,
  onDecided,
}: {
  dispute: Dispute;
  order: Order;
  heldKobo: number;
  onDecided: () => void;
}) {
  const [action, setAction] = useState<DisputeDecisionAction | "">("");
  const [explanation, setExplanation] = useState("");
  const [releaseNaira, setReleaseNaira] = useState("");
  const [refundNaira, setRefundNaira] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const releaseKobo = toKobo(releaseNaira);
  const refundKobo = toKobo(refundNaira);
  const splitSumKobo =
    releaseKobo !== null && refundKobo !== null
      ? releaseKobo + refundKobo
      : null;
  const splitAddsUp = splitSumKobo !== null && splitSumKobo === heldKobo;

  async function handleSubmit() {
    setError(null);

    if (action === "") {
      setError(
        "Cannot decide the dispute: no decision action is chosen. Choose release, refund or split.",
      );
      return;
    }

    const trimmed = explanation.trim();

    if (trimmed.length === 0) {
      setError(
        "Cannot decide the dispute: the explanation is empty. Write 1 to 2000 characters that both parties will see.",
      );
      return;
    }

    if (trimmed.length > 2000) {
      setError(
        `Cannot decide the dispute: the explanation is ${trimmed.length} characters. Shorten it to 2000 characters or fewer.`,
      );
      return;
    }

    if (action === "split") {
      if (releaseKobo === null || refundKobo === null) {
        setError(
          "Cannot decide the dispute: the split amounts are missing or invalid. Enter whole naira amounts for the release and the refund.",
        );
        return;
      }

      if (releaseKobo + refundKobo !== heldKobo) {
        setError(
          `Cannot decide the dispute: released plus refunded is ${formatCurrency(
            releaseKobo + refundKobo,
            order.currency,
          )} but the held amount is ${formatCurrency(
            heldKobo,
            order.currency,
          )}. Adjust the amounts so they add up exactly.`,
        );
        return;
      }
    }

    setSubmitting(true);

    try {
      await decideDispute(dispute.id, {
        action,
        amountKobo: heldKobo,
        releaseKobo: action === "split" ? releaseKobo : null,
        refundKobo: action === "split" ? refundKobo : null,
        explanation: trimmed,
      });
      onDecided();
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The decision could not be saved. Check the amounts and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-ink-900">
          Record a decision
        </h2>
        <p className="mt-1 text-sm leading-6 text-ink-700">
          Held amount:{" "}
          <span className="font-semibold text-ink-900">
            {formatCurrency(heldKobo, order.currency)}
          </span>
          . The decision and explanation are final and shown to both parties.
        </p>
      </div>

      {error ? <Alert variant="error">{error}</Alert> : null}

      <Select
        label="Decision"
        hint="Required. Choose release, refund or split."
        value={action}
        onChange={(event) =>
          setAction(event.target.value as DisputeDecisionAction | "")
        }
      >
        <option value="">Choose a decision</option>
        <option value="release">Release the held amount to the seller</option>
        <option value="refund">Refund the held amount to the buyer</option>
        <option value="split">Split the held amount</option>
      </Select>

      {action === "split" ? (
        <div className="space-y-3 rounded-lg border border-line p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Released to seller (₦)"
              type="number"
              min="0"
              step="0.01"
              value={releaseNaira}
              onChange={(event) => setReleaseNaira(event.target.value)}
            />
            <Input
              label="Refunded to buyer (₦)"
              type="number"
              min="0"
              step="0.01"
              value={refundNaira}
              onChange={(event) => setRefundNaira(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium text-ink-900">
              {formatCurrency(releaseKobo ?? 0, order.currency)} +{" "}
              {formatCurrency(refundKobo ?? 0, order.currency)} ={" "}
              {formatCurrency(splitSumKobo ?? 0, order.currency)}
            </span>
            <Badge variant={splitAddsUp ? "success" : "danger"}>
              {splitAddsUp
                ? "Adds up to the held amount"
                : `Held amount is ${formatCurrency(heldKobo, order.currency)}`}
            </Badge>
          </div>
        </div>
      ) : null}

      {action === "release" ? (
        <Alert variant="info">
          The full held amount of{" "}
          {formatCurrency(heldKobo, order.currency)} will be released to the
          seller.
        </Alert>
      ) : null}

      {action === "refund" ? (
        <Alert variant="info">
          The full held amount of{" "}
          {formatCurrency(heldKobo, order.currency)} will be refunded to the
          buyer.
        </Alert>
      ) : null}

      <Textarea
        label="Explanation"
        hint="Required. 1 to 2000 characters. Both parties will see this."
        value={explanation}
        onChange={(event) => setExplanation(event.target.value)}
      />

      <Button
        variant="primary"
        size="sm"
        onClick={() => void handleSubmit()}
        disabled={submitting}
      >
        {submitting ? "Saving decision…" : "Save final decision"}
      </Button>
    </Card>
  );
}
