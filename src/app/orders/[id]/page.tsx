import { Suspense } from "react";
import { OrderDetailView } from "@/components/orders/OrderDetailView";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";

export default function OrderDetailPage() {
  return (
    <Suspense
      fallback={
        <PageContainer width="narrow">
          <Card className="text-sm text-ink-700" role="status">
            Loading order…
          </Card>
        </PageContainer>
      }
    >
      <OrderDetailView />
    </Suspense>
  );
}
