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
    <section className="space-y-5 rounded-[28px] border border-line bg-surface p-6 sm:p-8">
      <div className="space-y-1.5 border-b border-line pb-5">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-500">
          Trust
        </p>
        <h2 className="text-lg font-medium tracking-[-0.02em] text-ink-900">
          Verification checks
        </h2>
        <p className="text-xs leading-relaxed text-ink-600">
          Simulated demo checks, not a real identity or business verification.
        </p>
      </div>

      <ul className="space-y-3">
        {checks.map((check) => {
          const passed = check.status === "demo_verified";

          return (
            <li
              key={check.name}
              className="space-y-2 rounded-xl border border-line bg-surface-card p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-ink-900">
                  {checkLabels[check.name]}
                </p>
                <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink-700">
                  {passed ? "Demo verified" : "Unverified"}
                </span>
              </div>
              <p className="text-[11px] text-ink-500">
                {check.checkedAt
                  ? `Checked ${formatDate(check.checkedAt)}`
                  : "Not checked in this demo"}
              </p>
              <p className="text-xs leading-relaxed text-ink-600">
                {check.explanation}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
