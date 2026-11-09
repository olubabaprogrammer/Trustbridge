import { RoleGuard } from "@/components/auth/RoleGuard";
import { TrackRecordView } from "@/components/sellers/TrackRecordView";

type ReviewerTrackRecordPageProps = {
  params: Promise<{ sellerId: string }>;
};

export default async function ReviewerTrackRecordPage({
  params,
}: ReviewerTrackRecordPageProps) {
  const { sellerId } = await params;

  return (
    <RoleGuard allowedRoles={["reviewer"]}>
      <TrackRecordView sellerId={sellerId} reviewer />
    </RoleGuard>
  );
}
