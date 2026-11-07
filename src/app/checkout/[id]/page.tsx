import { Suspense } from "react";
import { CheckoutView } from "@/components/orders/CheckoutView";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <PageContainer width="narrow">
          <Card className="text-sm text-ink-700" role="status">
            Loading checkout…
          </Card>
        </PageContainer>
      }
    >
      <CheckoutView />
    </Suspense>
  );
}
