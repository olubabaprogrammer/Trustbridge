"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/api/client";
import { submitInquiry } from "@/api/inquiries";
import { useCurrentUser } from "@/components/providers/CurrentUserProvider";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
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
      setError(err instanceof ApiError ? err.message : "Your request was not sent. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Request a quote from ${businessName}`}>
      {!user ? (
        <div className="space-y-4">
          <p className="text-base leading-6 text-ink-700">
            Log in as a buyer to send this seller a request, or try it with a demo buyer.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => router.push("/demo-login")}>
              Try the demo
            </Button>
            <Button onClick={() => router.push("/login")}>Log in</Button>
          </div>
        </div>
      ) : user.role !== "buyer" ? (
        <div className="space-y-4">
          <Alert variant="warning">
            Only buyers can send requests to sellers. Switch to a buyer account to continue.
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

          <Input
              label="What do you want to order?"
              type="text"
              required
              placeholder="e.g. 3-Piece Bespoke Agbada with Embroidery"
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
            />

          <Textarea
              label="Details and specifications"
              required
              rows={3}
              placeholder="Describe color, fabric preference, measurements, or style notes…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Target budget (₦, optional)"
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 75000"
                value={budgetNaira}
                onChange={(e) => setBudgetNaira(e.target.value)}
            />
            <Input
              label="Target date (optional)"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
            />
          </div>

          <Textarea
              label="First message to seller (optional)"
              rows={2}
              placeholder="Hi! I saw your portfolio and would love to collaborate on this…"
              value={initialMessage}
              onChange={(e) => setInitialMessage(e.target.value)}
            />

          <div className="flex items-center justify-end gap-3 border-t border-line pt-5">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Sending request…" : "Send request"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
