import { PageContainer } from "@/components/ui/PageContainer";

export function AppHeaderFallback() {
  return (
    <>
      <div className="border-b border-warning-600/20 bg-warning-50 px-4 py-2 text-center text-xs font-medium text-warning-700 sm:text-sm">
        Simulated payment, no real money. TrustBridge is a portfolio demo.
      </div>
      <header className="border-b border-line bg-surface">
        <PageContainer className="flex h-16 items-center justify-between gap-4">
          <span className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
              TB
            </span>
            <span className="text-lg font-semibold tracking-tight text-ink-900">
              TrustBridge
            </span>
          </span>
          <span className="text-xs text-ink-500">Loading navigation…</span>
        </PageContainer>
      </header>
    </>
  );
}
