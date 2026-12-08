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
    <Card tone="dark" className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">
          Milestones
        </h2>
        <Badge variant="neutral">{milestones.length}</Badge>
      </div>

      {milestones.length === 0 ? (
        <p className="text-sm text-white/60">No milestones yet.</p>
      ) : (
        <ol className="space-y-4">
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
                className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5"
              >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-white/50">
                    Milestone {milestone.position}
                  </p>
                  <h3 className="mt-0.5 text-sm font-semibold text-white">
                    {milestone.title}
                  </h3>
                </div>
                <MilestoneStatusBadge status={milestone.status} />
              </div>
              {milestone.description ? (
                <p className="mt-2 text-sm leading-6 text-white/70">
                  {milestone.description}
                </p>
              ) : null}
              <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-white/50">Amount</dt>
                  <dd className="mt-0.5 font-medium text-white">
                    {formatCurrency(milestone.amountKobo, order.currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-white/50">Due</dt>
                  <dd className="mt-0.5 text-white/80">
                    {formatDate(milestone.dueDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-white/50">Submitted</dt>
                  <dd className="mt-0.5 text-white/80">
                    {milestone.submittedAt
                      ? formatDate(milestone.submittedAt)
                      : "Not yet"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-white/50">Approved</dt>
                  <dd className="mt-0.5 text-white/80">
                    {milestone.approvedAt
                      ? formatDate(milestone.approvedAt)
                      : "Not yet"}
                  </dd>
                </div>
              </dl>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-xs text-white/50">Release</span>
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
                      <span className="text-xs text-white/50">
                        {formatDateTime(milestoneRelease.createdAt)}
                      </span>
                    </>
                  ) : (
                    <Badge variant="neutral">Not released</Badge>
                  )
                ) : (
                  <span className="text-xs text-white/50">
                    Release status unavailable.
                  </span>
                )}
              </div>
              {latestChangeRequest ? (
                <Alert variant="warning" className="mt-3 space-y-1">
                  <p className="font-semibold text-white">
                    Changes requested for &quot;{milestone.title}&quot;
                  </p>
                  <p className="font-normal text-white/80">
                    &quot;{latestChangeRequest.reason}&quot;
                  </p>
                  <p className="text-xs font-normal text-white/60">
                    {userNames.get(latestChangeRequest.actorId) ??
                      "Buyer"}{" "}
                    · {formatDateTime(latestChangeRequest.createdAt)} ·
                    Change request {changeRequests.length} of 3
                  </p>
                </Alert>
              ) : null}
              {milestoneEvidence.length > 0 ? (
                <div className="mt-3 space-y-2 rounded-xl border border-white/10 bg-black/40 p-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-white/50">
                    Evidence
                  </p>
                  <ol className="space-y-3">
                    {milestoneEvidence.map((item, index) => (
                      <li
                        key={item.id}
                        className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-white/80">
                            Submission {index + 1}
                          </p>
                          <p className="text-xs text-white/50">
                            {formatDateTime(item.createdAt)}
                          </p>
                        </div>
                        <p className="mt-1 text-sm leading-6 text-white/70">
                          {item.description}
                        </p>
                        {item.url ? (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-block text-sm font-medium text-[#F64302] hover:underline"
                          >
                            {item.url}
                          </a>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                  <p className="text-xs leading-5 text-white/50">
                    Evidence is a claim by the seller, not proof.
                  </p>
                </div>
              ) : milestone.status === "submitted" ? (
                <div className="mt-3 space-y-2 rounded-xl border border-white/10 bg-black/40 p-3">
                  <p className="text-xs font-medium uppercase tracking-wider text-white/50">
                    Evidence
                  </p>
                  <p className="text-sm text-white/70">
                    Evidence submitted for this milestone.
                  </p>
                  <p className="text-xs leading-5 text-white/50">
                    Evidence is a claim by the seller, not proof.
                  </p>
                </div>
              ) : null}
              {canReviewMilestone ? (
                <div className="mt-3 space-y-3 rounded-xl border border-white/10 bg-black/40 p-4">
                  <p className="text-xs font-medium uppercase tracking-wider text-white/50">
                    Buyer review
                  </p>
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
                      size="sm"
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
                      size="sm"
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
                <div className="mt-3 space-y-3 rounded-xl border border-white/10 bg-black/40 p-4">
                  <p className="text-xs font-medium uppercase tracking-wider text-white/50">
                    Submit evidence
                  </p>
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
                    size="sm"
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
