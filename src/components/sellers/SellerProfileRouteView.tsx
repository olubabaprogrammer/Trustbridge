"use client";

import { useParams } from "next/navigation";
import { SellerProfileView } from "@/components/sellers/SellerProfileView";

export function SellerProfileRouteView() {
  const params = useParams<{ businessId: string }>();

  return <SellerProfileView businessId={params.businessId} />;
}
