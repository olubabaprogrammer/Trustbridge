"use client";

import { useParams } from "next/navigation";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { TrackRecordView } from "@/components/sellers/TrackRecordView";

export function ReviewerTrackRecordRouteView() {
  const params = useParams<{ sellerId: string }>();

  return (
    <RoleGuard allowedRoles={["reviewer"]}>
      <TrackRecordView sellerId={params.sellerId} reviewer />
    </RoleGuard>
  );
}
