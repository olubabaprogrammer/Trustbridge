import { RoleGuard } from "@/components/auth/RoleGuard";
import { TrackRecordView } from "@/components/sellers/TrackRecordView";

export default function SellerTrackRecordPage() {
  return (
    <RoleGuard allowedRoles={["seller"]}>
      <TrackRecordView />
    </RoleGuard>
  );
}
