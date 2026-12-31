"use client";

import { useState } from "react";
import { ApiError } from "@/api/client";
import {
  submitDisputeEvidence,
  withdrawDispute,
} from "@/api/disputes";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import {
  disputeOutcomeLabels,
  disputeReasonLabels,
  disputeStatusLabels,
  disputeStatusVariants,
  isDisputeOpen,
} from "@/lib/disputeLabels";
import { DISPUTE_EVIDENCE_DISCLAIMER } from "@/lib/disputeText";
import type { Dispute, Order, User } from "@/types";

function roleLabel(role: Dispute["evidence"][number]["submittedByRole"]) {
  return role === "buyer" ? "Buyer" : "Seller";
}

export function DisputeCard({
  order,
  user,
  userNames,
  dispute,
  onChanged,
}: {
  order: Order;
  user: User;
  userNames: Map<string, string>;
  dispute: Dispute;
  onChanged: () => void;
}) {
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [evidenceSubmitting, setEvidenceSubmitting] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);

  const isParty =
    (user.role === "buyer" && order.buyerId === user.id) ||
    (user.role === "seller" && order.sellerId === user.id);
  const canAddEvidence = isParty && isDisputeOpen(dispute.status);
  const canWithdraw =
    dispute.raisedBy === user.id && isDisputeOpen(dispute.status);

  const sortedEvidence = [...dispute.evidence].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );

  async function handleAddEvidence() {
    setEvidenceError(null);
    const trimmed = description.trim();

    if (trimmed.length === 0) {
      setEvidenceError(
        "Cannot add evidence: the description is empty. Describe your evidence in 1 to 2000 characters.",
      );
      return;
    }

    if (trimmed.length > 2000) {
      setEvidenceError(
        `Cannot add evidence: the description is ${trimmed.length} characters. Shorten it to 2000 characters or fewer.`,
      );
      return;
    }

    const trimmedUrl = url.trim();

    if (
      trimmedUrl.length > 0 &&
      !/^https?:\/\/\S+$/.test(trimmedUrl)
    ) {
      setEvidenceError(
        "Cannot add evidence: the link is not a valid http(s) URL. Enter a full link starting with http:// or https://, or leave it empty.",
      );
      return;
    }

    setEvidenceSubmitting(true);

    try {
      await submitDisputeEvidence(dispute.id, {
        description: trimmed,
        url: trimmedUrl.length > 0 ? trimmedUrl : null,
      });
      setDescription("");
      setUrl("");
      onChanged();
    } catch (caught: unknown) {
      setEvidenceError(
        caught instanceof ApiError
          ? caught.message
          : "The evidence could not be added. Check the details and try again.",
      );
    } finally {
      setEvidenceSubmitting(false);
    }
  }

  async function handleWithdraw() {
    setWithdrawError(null);
    setWithdrawSubmitting(true);

    try {
      await withdrawDispute(dispute.id);
      onChanged();
    } catch (caught: unknown) {
      setWithdrawError(
        caught instanceof ApiError
          ? caught.message
          : "The dispute could not be withdrawn. Try again or ask a reviewer to decide it.",
      );
    } finally {
      setWithdrawSubmitting(false);
    }
  }

  return (
    <Card tone="open" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">Dispute</h2>
            <Badge variant={disputeStatusVariants[dispute.status]}>
              {disputeStatusLabels[dispute.status]}
            </Badge>
          </div>
          <p className="mt-1 text-base text-ink-700">
            {disputeReasonLabels[dispute.reasonCategory]}
          </p>
        </div>
        <p className="text-sm text-ink-600">
          Opened by {userNames.get(dispute.raisedBy) ?? dispute.raisedBy} ·{" "}
          {formatDateTime(dispute.createdAt)}
        </p>
      </div>

      <p className="max-w-[70ch] text-base leading-6 text-ink-700">{dispute.description}</p>

      <dl className="grid gap-4 border-y border-line py-5 text-base sm:grid-cols-3">
        <div>
          <dt className="text-sm text-ink-600">Held at opening</dt>
          <dd className="mt-0.5 font-medium text-ink-900">
            {formatCurrency(dispute.heldAtOpeningKobo, order.currency)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-600">Response deadline</dt>
          <dd className="mt-0.5 font-medium text-ink-900">
            {formatDate(dispute.responseDeadlineAt)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-600">Assigned reviewer</dt>
          <dd className="mt-0.5 font-medium text-ink-900">
            {dispute.assignedReviewerId
              ? (userNames.get(dispute.assignedReviewerId) ??
                dispute.assignedReviewerId)
              : "Not taken yet"}
          </dd>
        </div>
      </dl>

      <div className="space-y-2">
        <h3 className="text-lg font-medium tracking-[-0.02em] text-ink-900">
          Evidence ({sortedEvidence.length})
        </h3>
        {sortedEvidence.length === 0 ? (
          <p className="text-sm text-ink-600">
            No evidence has been submitted yet.
          </p>
        ) : (
          <ol className="space-y-3">
            {sortedEvidence.map((item) => (
              <li
                key={item.id}
                className="rounded-[20px] bg-surface-card p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="neutral">
                    {roleLabel(item.submittedByRole)}
                  </Badge>
                  <p className="text-sm font-medium text-ink-900">
                    {userNames.get(item.submittedBy) ?? item.submittedBy}
                  </p>
                  <p className="text-sm text-ink-600">
                    {formatDateTime(item.createdAt)}
                  </p>
                </div>
                <p className="mt-1 text-base leading-6 text-ink-700">
                  {item.description}
                </p>
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block break-all text-sm font-medium text-ink-900 underline decoration-field underline-offset-4 hover:decoration-ink-900"
                  >
                    {item.url}
                  </a>
                ) : null}
              </li>
            ))}
          </ol>
        )}
        <p className="text-sm leading-6 text-ink-600">
          {DISPUTE_EVIDENCE_DISCLAIMER}
        </p>
      </div>

      {dispute.decision ? (
        <div className="space-y-3 rounded-[20px] bg-surface-card p-4">
          <p className="text-sm font-medium text-ink-900">
            Reviewer decision: {disputeOutcomeLabels[dispute.decision.outcome]}
          </p>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-sm text-ink-600">Released to seller</dt>
              <dd className="mt-0.5 font-medium text-ink-900">
                {dispute.decision.releaseKobo === null
                  ? "None"
                  : formatCurrency(
                      dispute.decision.releaseKobo,
                      order.currency,
                    )}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-ink-600">Refunded to buyer</dt>
              <dd className="mt-0.5 font-medium text-ink-900">
                {dispute.decision.refundKobo === null
                  ? "None"
                  : formatCurrency(
                      dispute.decision.refundKobo,
                      order.currency,
                    )}
              </dd>
            </div>
          </dl>
          <p className="text-sm leading-6 text-ink-700">
            {dispute.decision.explanation}
          </p>
          <p className="text-sm text-ink-600">
            {userNames.get(dispute.decision.reviewerId) ??
              dispute.decision.reviewerId}{" "}
            · {formatDateTime(dispute.decision.decidedAt)}
          </p>
        </div>
      ) : null}

      {canAddEvidence ? (
        <div className="space-y-4 border-t border-line pt-5">
          <h3 className="text-lg font-medium tracking-[-0.02em] text-ink-900">
            Add your evidence
          </h3>
          {evidenceError ? (
            <Alert variant="error">{evidenceError}</Alert>
          ) : null}
          <Textarea
            label="Evidence description"
            hint="Required. 1 to 2000 characters."
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <Input
            label="Evidence link"
            hint="Optional. A full http(s) link to a photo or document."
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />
          <Button
            variant="primary"
            size="lg"
            onClick={() => void handleAddEvidence()}
            disabled={evidenceSubmitting}
          >
            {evidenceSubmitting ? "Adding evidence…" : "Add evidence"}
          </Button>
        </div>
      ) : null}

      {canWithdraw ? (
        <div className="space-y-2">
          {withdrawError ? (
            <Alert variant="error">{withdrawError}</Alert>
          ) : null}
          <Button
            variant="danger-outline"
            size="lg"
            onClick={() => setConfirmingWithdraw(true)}
            disabled={withdrawSubmitting}
          >
            {withdrawSubmitting ? "Withdrawing…" : "Withdraw dispute"}
          </Button>
          {confirmingWithdraw ? (
            <Modal
              isOpen
              onClose={() => setConfirmingWithdraw(false)}
              title="Withdraw this dispute?"
            >
              <p className="text-base leading-6 text-ink-600">
                The dispute closes and the reviewer will not decide it. This
                cannot be undone, and it still counts toward the limit of three
                disputes on an order.
              </p>
              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => setConfirmingWithdraw(false)}
                >
                  Keep dispute
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    setConfirmingWithdraw(false);
                    void handleWithdraw();
                  }}
                >
                  Yes, withdraw
                </Button>
              </div>
            </Modal>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
