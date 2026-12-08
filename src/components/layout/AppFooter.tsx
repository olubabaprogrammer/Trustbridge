import { PageContainer } from "@/components/ui/PageContainer";

export function AppFooter() {
  return (
    <footer className="border-t border-line">
      <PageContainer className="flex flex-col gap-2 py-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="t-label text-mid">
          TrustBridge portfolio demo. All data is mock data.
        </p>
        <p className="t-label text-mid">Simulated payment, no real money.</p>
      </PageContainer>
    </footer>
  );
}
