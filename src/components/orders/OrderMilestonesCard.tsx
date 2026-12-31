import type { Dispatch, SetStateAction } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { MilestoneStatusBadge } from "@/components/ui/MilestoneStatusBadge";
import { Textarea } from "@/components/ui/Textarea";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import type {
  EvidenceItem,
  Order,
  OrderEvent,
  OrderPaymentLedger,
  User,
} from "@/types";
import {
  getChangeRequests,
  getEvidenceForMilestone,
} from "@/components/orders/orderDetailHelpers";

export function OrderMilestonesCard({
  order,
  user,
  evidence,
  ledger,
  userNames,
  evidenceDrafts,
  changeRequestDrafts,
  pendingActionKey,
  canSubmitEvidence,
  setEvidenceDrafts,
  setChangeRequestDrafts,
  handleAction,
  handleRequestChanges,
  handleSubmitMilestone,
}: {
  order: Order;
  user: User;
  evidence: EvidenceItem[];
  ledger: OrderPaymentLedger | null;
  userNames: Map<string, string>;
  evidenceDrafts: Record<string, { note: string; url: string }>;
  changeRequestDrafts: Record<string, string>;
  pendingActionKey: string | null;
  canSubmitEvidence: boolean;
  setEvidenceDrafts: Dispatch<
    SetStateAction<Record<string, { note: string; url: string }>>
  >;
  setChangeRequestDrafts: Dispatch<SetStateAction<Record<string, string>>>;
  handleAction: (event: OrderEvent) => Promise<void>;
  handleRequestChanges: (milestoneId: string) => Promise<void>;
  handleSubmitMilestone: (milestoneId: string) => Promise<void>;
}) {
  const milestones = order.agreement?.milestones ?? [];

  return (
    <Card tone="open" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
          Milestones
        </h2>
        <Badge variant="neutral">{milestones.length}</Badge>
      </div>

      {milestones.length === 0 ? (
        <p className="text-sm text-ink-600">No milestones yet.</p>
      ) : (
        <ol className="space-y-8">
          {milestones.map((milestone) => {
            const milestoneEvidence = getEvidenceForMilestone(
              evidence,
              milestone.id,
            );
            const changeRequests = getChangeRequests(
              order,
              milestone.id,
            );
            const latestChangeRequest = changeRequests.at(-1);
            const milestoneRelease = ledger?.entries.find(
              (entry) =>
                entry.type === "released" &&
                entry.milestoneId === milestone.id,
            );
            const canReviewMilestone =
              user.role === "buyer" &&
              order.buyerId === user.id &&
              order.status === "in_progress" &&
              milestone.status === "submitted";

            return (
              <li
                key={milestone.id}
                className="border-t border-line pt-6 first:border-t-0 first:pt-0"
              >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="flex min-w-0 gap-3 text-xl font-medium tracking-[-0.02em] text-ink-900">
                  <span className="font-normal text-ink-600">
                    {milestone.position}
                  </span>
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {milestone.title}
                  </span>
                </h3>
                <MilestoneStatusBadge status={milestone.status} />
              </div>
              {milestone.description ? (
                <p className="mt-2 text-base leading-6 text-ink-700">
                  {milestone.description}
                </p>
              ) : null}
              <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-sm text-ink-600">Amount</dt>
                  <dd className="mt-0.5 text-base font-medium text-ink-900">
                    {formatCurrency(milestone.amountKobo, order.currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-600">Due</dt>
                  <dd className="mt-0.5 text-base text-ink-700">
                    {formatDate(milestone.dueDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-600">Submitted</dt>
                  <dd className="mt-0.5 text-base text-ink-700">
                    {milestone.submittedAt
                      ? formatDate(milestone.submittedAt)
                      : "Not yet"}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-600">Approved</dt>
                  <dd className="mt-0.5 text-base text-ink-700">
                    {milestone.approvedAt
                      ? formatDate(milestone.approvedAt)
                      : "Not yet"}
                  </dd>
                </div>
              </dl>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-sm text-ink-600">Release</span>
                {ledger ? (
                  milestoneRelease ? (
                    <>
                      <Badge variant="success">
                        Released{" "}
                        {formatCurrency(
                          milestoneRelease.amountKobo,
                          order.currency,
                        )}
                      </Badge>
                      <span className="text-sm text-ink-600">
                        {formatDateTime(milestoneRelease.createdAt)}
                      </span>
                    </>
                  ) : (
                    <Badge variant="neutral">Not released</Badge>
                  )
                ) : (
                  <span className="text-sm text-ink-600">
                    Release status unavailable.
                  </span>
                )}
              </div>
              {latestChangeRequest ? (
                <Alert variant="warning" className="mt-3 space-y-1">
                  <p className="font-medium text-ink-900">
                    Changes requested for &quot;{milestone.title}&quot;
                  </p>
                  <p className="font-normal text-ink-700">
                    &quot;{latestChangeRequest.reason}&quot;
                  </p>
                  <p className="text-sm font-normal text-ink-600">
                    {userNames.get(latestChangeRequest.actorId) ??
                      "Buyer"}{" "}
                    · {formatDateTime(latestChangeRequest.createdAt)} ·
                    Change request {changeRequests.length} of 3
                  </p>
                </Alert>
              ) : null}
              {milestoneEvidence.length > 0 ? (
                <div className="mt-3 space-y-2 rounded-[20px] bg-surface-card p-5">
                  <h4 className="text-base font-medium text-ink-900">
                    Evidence
                  </h4>
                  <ol className="space-y-3">
                    {milestoneEvidence.map((item, index) => (
                      <li
                        key={item.id}
                        className="border-t border-line pt-3 first:border-t-0 first:pt-0"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-ink-700">
                            Submission {index + 1}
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
                  <p className="text-sm leading-6 text-ink-600">
                    Evidence is a claim by the seller, not proof.
                  </p>
                </div>
              ) : milestone.status === "submitted" ? (
                <div className="mt-3 space-y-2 rounded-[20px] bg-surface-card p-5">
                  <h4 className="text-base font-medium text-ink-900">
                    Evidence
                  </h4>
                  <p className="text-sm text-ink-600">
                    Evidence submitted for this milestone.
                  </p>
                  <p className="text-sm leading-6 text-ink-600">
                    Evidence is a claim by the seller, not proof.
                  </p>
                </div>
              ) : null}
              {canReviewMilestone ? (
                <div className="mt-3 space-y-3 rounded-[20px] bg-surface-card p-5">
                  <h4 className="text-base font-medium text-ink-900">
                    Buyer review
                  </h4>
                  <Textarea
                    label="Reason for changes"
                    hint="Required only if you request changes. 1–2000 characters."
                    value={changeRequestDrafts[milestone.id] ?? ""}
                    onChange={(event) =>
                      setChangeRequestDrafts((current) => ({
                        ...current,
                        [milestone.id]: event.target.value,
                      }))
                    }
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={() =>
                        void handleAction({
                          type: "approve_milestone",
                          milestoneId: milestone.id,
                        })
                      }
                      disabled={pendingActionKey !== null}
                    >
                      {pendingActionKey ===
                      `approve_milestone:${milestone.id}`
                        ? "Approving…"
                        : "Approve milestone"}
                    </Button>
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => handleRequestChanges(milestone.id)}
                      disabled={pendingActionKey !== null}
                    >
                      {pendingActionKey ===
                      `request_milestone_changes:${milestone.id}`
                        ? "Requesting…"
                        : "Request changes"}
                    </Button>
                  </div>
                </div>
              ) : null}
              {canSubmitEvidence &&
              (milestone.status === "pending" ||
                milestone.status === "in_progress") ? (
                <div className="mt-3 space-y-3 rounded-[20px] bg-surface-card p-5">
                  <h4 className="text-base font-medium text-ink-900">
                    Submit evidence
                  </h4>
                  <Textarea
                    label="Evidence note"
                    hint="Required. Describe the delivered work."
                    value={evidenceDrafts[milestone.id]?.note ?? ""}
                    onChange={(event) =>
                      setEvidenceDrafts((current) => ({
                        ...current,
                        [milestone.id]: {
                          note: event.target.value,
                          url: current[milestone.id]?.url ?? "",
                        },
                      }))
                    }
                  />
                  <Input
                    label="Evidence link"
                    hint="Optional. A link such as a photo or document."
                    value={evidenceDrafts[milestone.id]?.url ?? ""}
                    onChange={(event) =>
                      setEvidenceDrafts((current) => ({
                        ...current,
                        [milestone.id]: {
                          note: current[milestone.id]?.note ?? "",
                          url: event.target.value,
                        },
                      }))
                    }
                  />
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => handleSubmitMilestone(milestone.id)}
                    disabled={pendingActionKey !== null}
                  >
                    {pendingActionKey === milestone.id
                      ? "Submitting…"
                      : "Submit milestone"}
                  </Button>
                </div>
              ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
