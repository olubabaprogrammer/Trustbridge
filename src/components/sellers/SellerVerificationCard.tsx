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
    <Card tone="dark" className="p-5 sm:p-6 space-y-4 bg-surface-card border border-white/10 rounded-2xl">
      <div className="space-y-1">
        <span className="font-bubbledot text-xs text-white/50 block">02 · TRUST</span>
        <h2 className="text-lg font-mono font-bold text-white uppercase">
          Verification checks
        </h2>
        <p className="text-xs font-mono text-ink-600">
          Simulated demo checks, not a real identity or business verification.
        </p>
      </div>

      <ul className="space-y-2">
        {checks.map((check) => {
          const passed = check.status === "demo_verified";

          return (
            <li
              key={check.name}
              className="rounded-xl border border-white/10 bg-white/5 p-3.5 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-mono font-bold text-white uppercase">
                  {checkLabels[check.name]}
                </p>
                <Badge variant={passed ? "success" : "neutral"}>
                  {passed ? "Demo verified" : "Unverified"}
                </Badge>
              </div>
              <p className="text-[11px] font-mono text-ink-500">
                {check.checkedAt
                  ? `Checked ${formatDate(check.checkedAt)}`
                  : "Not checked in this demo"}
              </p>
              <p className="pt-1 text-xs font-mono leading-relaxed text-ink-600">
                {check.explanation}
              </p>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
