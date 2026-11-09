import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { formatDate } from "@/lib/format";
import type { PublicVerificationCheck } from "@/types/sellers";

const checkLabels: Record<PublicVerificationCheck["name"], string> = {
  identity: "Identity",
  business_registration: "Business registration",
  phone: "Phone",
};

type SellerVerificationCardProps = {
  checks: PublicVerificationCheck[];
};

export function SellerVerificationCard({
  checks,
}: SellerVerificationCardProps) {
  return (
    <Card className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-ink-900">
          Verification checks
        </h2>
        <p className="text-sm leading-6 text-ink-700">
          Simulated demo checks, not a real identity or business verification.
        </p>
      </div>

      <ul className="space-y-3">
        {checks.map((check) => {
          const passed = check.status === "demo_verified";

          return (
            <li
              key={check.name}
              className="rounded-lg border border-line p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink-900">
                  {checkLabels[check.name]}
                </p>
                <Badge variant={passed ? "success" : "neutral"}>
                  {passed ? "Demo verified" : "Unverified"}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-ink-500">
                {check.checkedAt
                  ? `Checked ${formatDate(check.checkedAt)}`
                  : "Not checked in this demo"}
              </p>
              <p className="mt-2 text-sm leading-6 text-ink-700">
                {check.explanation}
              </p>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
