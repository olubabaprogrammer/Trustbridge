import { SellerProfileView } from "@/components/sellers/SellerProfileView";

type SellerProfilePageProps = {
  params: Promise<{ businessId: string }>;
};

export default async function SellerProfilePage({
  params,
}: SellerProfilePageProps) {
  const { businessId } = await params;

  return <SellerProfileView businessId={businessId} />;
}
