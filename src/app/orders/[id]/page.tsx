import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderDetailView } from "@/components/orders/OrderDetailView";
import { PageSkeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: "Order" };

export default function OrderDetailPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading order…" />}>
      <OrderDetailView />
    </Suspense>
  );
}
