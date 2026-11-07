import { Suspense } from "react";
import { OrderEditView } from "@/components/orders/OrderEditView";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";

export default function EditOrderPage() {
  return (
    <Suspense
      fallback={
        <PageContainer width="narrow">
          <Card className="text-sm text-ink-700" role="status">
            Loading the draft…
          </Card>
        </PageContainer>
      }
    >
      <OrderEditView />
    </Suspense>
  );
}
