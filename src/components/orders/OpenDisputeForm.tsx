"use client";

import { useState } from "react";
import { ApiError } from "@/api/client";
import { openDispute } from "@/api/disputes";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  disputeReasonCategories,
  disputeReasonLabels,
} from "@/lib/disputeLabels";
import type { DisputeReasonCategory, Order } from "@/types";

export function OpenDisputeForm({
  order,
  onOpened,
}: {
  order: Order;
  onOpened: () => void;
}) {
  const [reasonCategory, setReasonCategory] = useState<
    DisputeReasonCategory | ""
  >("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);

    if (reasonCategory === "") {
      setError(
        "Cannot open a dispute: no reason category is selected. Choose the category that best matches the problem.",
      );
      return;
    }

    const trimmed = description.trim();

    if (trimmed.length === 0) {
      setError(
        "Cannot open a dispute: the description is empty. Describe what went wrong in 1 to 2000 characters.",
      );
      return;
    }

    if (trimmed.length > 2000) {
      setError(
        `Cannot open a dispute: the description is ${trimmed.length} characters. Shorten it to 2000 characters or fewer.`,
      );
      return;
    }

    setSubmitting(true);

    try {
      await openDispute(order.id, {
        reasonCategory,
        description: trimmed,
      });
      setReasonCategory("");
      setDescription("");
      onOpened();
    } catch (caught: unknown) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "The dispute could not be opened. Check the details and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card tone="open" className="max-w-3xl space-y-5">
      <div>
        <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">Open a dispute</h2>
        <p className="mt-1 text-base leading-6 text-ink-600">
          Opening a dispute freezes the simulated held funds until an
          independent reviewer decides. A reason category and a description
          are required.
        </p>
      </div>
      {error ? <Alert variant="error">{error}</Alert> : null}
      <Select
        label="Reason category"
        hint="Required. Choose the option that best matches the problem."
        value={reasonCategory}
        onChange={(event) =>
          setReasonCategory(event.target.value as DisputeReasonCategory | "")
        }
      >
        <option value="">Choose a reason category</option>
        {disputeReasonCategories.map((category) => (
          <option key={category} value={category}>
            {disputeReasonLabels[category]}
          </option>
        ))}
      </Select>
      <Textarea
        label="What went wrong?"
        hint="Required. 1 to 2000 characters. Explain the problem and what you want the reviewer to know."
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <Button
        variant="danger-outline"
        size="lg"
        onClick={() => void handleSubmit()}
        disabled={submitting}
      >
        {submitting ? "Opening dispute…" : "Open dispute"}
      </Button>
    </Card>
  );
}
