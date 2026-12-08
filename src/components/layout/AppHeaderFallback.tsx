import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { PageContainer } from "@/components/ui/PageContainer";

export function AppHeaderFallback() {
  return (
    <>
      <AnnouncementBar />
      <header className="h-[88px] border-b border-line bg-lichen/90 backdrop-blur-[10px]">
        <PageContainer className="flex h-full items-center justify-between gap-4">
          <span className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center bg-ink text-xs font-semibold text-lichen">
              TB
            </span>
            <span className="text-base font-semibold tracking-tight text-ink">
              TrustBridge
            </span>
          </span>
          <span className="t-label text-mid">Loading navigation…</span>
        </PageContainer>
      </header>
    </>
  );
}
