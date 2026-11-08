import { Suspense } from "react";
import { DisputeCaseView } from "@/components/disputes/DisputeCaseView";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";

export default function DisputeCasePage() {
  return (
    <Suspense
      fallback={
        <PageContainer width="narrow">
          <Card className="text-sm text-ink-700" role="status">
            Loading dispute…
          </Card>
        </PageContainer>
      }
    >
      <DisputeCaseView />
    </Suspense>
  );
}
