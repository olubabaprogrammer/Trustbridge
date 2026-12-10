import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { PageContainer } from "@/components/ui/PageContainer";

export function AppHeaderFallback() {
  return (
    <>
      <AnnouncementBar />
      <header>
        <PageContainer>
          <span>
            <span>TB</span>
            <span>TrustBridge</span>
          </span>
          <span>Loading navigation…</span>
        </PageContainer>
      </header>
    </>
  );
}
