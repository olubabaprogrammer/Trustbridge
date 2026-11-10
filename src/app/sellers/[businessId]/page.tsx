import { Suspense } from "react";
import { SellerProfileRouteView } from "@/components/sellers/SellerProfileRouteView";
import { Card } from "@/components/ui/Card";
import { PageContainer } from "@/components/ui/PageContainer";

export default function SellerProfilePage() {
  return (
    <Suspense
      fallback={
        <PageContainer>
          <Card className="text-sm text-ink-700" role="status">
            Loading seller profile…
          </Card>
        </PageContainer>
      }
    >
      <SellerProfileRouteView />
    </Suspense>
  );
}
