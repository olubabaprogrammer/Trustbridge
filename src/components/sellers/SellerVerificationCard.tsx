import { Badge } from "@/components/ui/Badge";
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
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-2xl font-normal tracking-[-0.03em] text-ink-900">
          Verification checks
        </h2>
        <p className="text-pretty text-base leading-6 text-ink-600">
          Simulated demo checks, not a real identity or business verification.
        </p>
      </div>

      <ul className="divide-y divide-line border-t border-line">
        {checks.map((check) => {
          const passed = check.status === "demo_verified";

          return (
            <li key={check.name} className="space-y-1 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-lg font-medium tracking-[-0.02em] text-ink-900">
                  {checkLabels[check.name]}
                </p>
                <Badge variant={passed ? "success" : "neutral"}>
                  {passed ? "Demo verified" : "Unverified"}
                </Badge>
              </div>
              <p className="text-sm text-ink-700">
                {check.checkedAt
                  ? `Checked ${formatDate(check.checkedAt)}`
                  : "Not checked in this demo"}
              </p>
              <p className="text-pretty text-sm leading-5 text-ink-600">
                {check.explanation}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
