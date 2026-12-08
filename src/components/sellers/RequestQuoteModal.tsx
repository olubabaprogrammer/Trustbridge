"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitInquiry } from "@/api/inquiries";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";

type RequestQuoteModalProps = {
  isOpen: boolean;
  onClose: () => void;
  businessId: string;
  businessName: string;
};

export function RequestQuoteModal({
  isOpen,
  onClose,
  businessId,
  businessName,
}: RequestQuoteModalProps) {
  const router = useRouter();
  const { user } = useCurrentUser();

  const [itemTitle, setItemTitle] = useState("");
  const [description, setDescription] = useState("");
  const [budgetNaira, setBudgetNaira] = useState("");
  const [deadline, setDeadline] = useState("");
  const [initialMessage, setInitialMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!itemTitle.trim() || !description.trim()) {
      setError("Please provide an item title and description.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const budgetKobo = budgetNaira ? Math.round(parseFloat(budgetNaira) * 100) : null;
      const inquiry = await submitInquiry({
        businessId,
        itemTitle,
        description,
        targetBudgetKobo: budgetKobo,
        targetDeadline: deadline || null,
        initialMessage: initialMessage.trim() || undefined,
      });

      onClose();
      router.push(`/inquiries/${inquiry.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Contact & Request Quote from ${businessName}`}>
      {!user ? (
        <div className="space-y-4">
          <p className="text-sm text-ink-700">
            Please log in or select a demo buyer persona to send an inquiry to this seller.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => router.push("/login")}>Go to Log in</Button>
          </div>
        </div>
      ) : user.role === "seller" ? (
        <div className="space-y-4">
          <Alert variant="warning">
            You are currently browsing as a <strong>Seller</strong>. Switch to a Buyer account (or use Demo Switcher in the top bar) to submit order requests.
          </Alert>
          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert variant="error">{error}</Alert>}

          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">
              What do you want to order? *
            </label>
            <Input
              type="text"
              required
              placeholder="e.g. 3-Piece Bespoke Agbada with Embroidery"
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">
              Details & Specifications *
            </label>
            <Textarea
              required
              rows={3}
              placeholder="Describe color, fabric preference, measurements, or style notes…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-ink-900 mb-1">
                Target Budget (₦, optional)
              </label>
              <Input
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 75000"
                value={budgetNaira}
                onChange={(e) => setBudgetNaira(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink-900 mb-1">
                Target Date (optional)
              </label>
              <Input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink-900 mb-1">
              First message to seller
            </label>
            <Textarea
              rows={2}
              placeholder="Hi! I saw your portfolio and would love to collaborate on this..."
              value={initialMessage}
              onChange={(e) => setInitialMessage(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-line">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Sending Request…" : "Send Request & Start Chat"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
