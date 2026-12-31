import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutView } from "@/components/orders/CheckoutView";
import { PageSkeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: "Simulated checkout" };

export default function CheckoutPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading checkout…" />}>
      <CheckoutView />
    </Suspense>
  );
}
