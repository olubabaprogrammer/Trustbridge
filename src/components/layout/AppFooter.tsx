import { PageContainer } from "@/components/ui/PageContainer";

export function AppFooter() {
  return (
    <footer className="border-t border-line bg-black/60 backdrop-blur-md relative z-10">
      <PageContainer className="flex flex-col gap-2 py-6 text-xs font-mono text-ink-500 sm:flex-row sm:items-center sm:justify-between">
        <p>TrustBridge portfolio demo. All data is mock data.</p>
        <p className="font-medium text-warning-600">
          Simulated payment, no real money.
        </p>
      </PageContainer>
    </footer>
  );
}
