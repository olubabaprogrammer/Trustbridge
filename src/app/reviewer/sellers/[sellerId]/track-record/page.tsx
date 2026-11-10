import { Suspense } from "react";
import { ReviewerTrackRecordRouteView } from "@/components/sellers/ReviewerTrackRecordRouteView";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";

export default function ReviewerTrackRecordPage() {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <Card className="text-sm text-ink-700" role="status">
            Loading seller track record…
          </Card>
        </PageContainer>
      }
    >
      <ReviewerTrackRecordRouteView />
    </Suspense>
  );
}
