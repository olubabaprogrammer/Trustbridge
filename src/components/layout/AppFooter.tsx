import { PageContainer } from "@/components/ui/PageContainer";

export function AppFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <PageContainer className="flex flex-col gap-2 py-6 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between sm:text-sm">
        <p>TrustBridge portfolio demo. All data is mock data.</p>
        <p className="font-medium text-warning-700">
          Simulated payment, no real money.
        </p>
      </PageContainer>
    </footer>
  );
}
