import { fetchJson } from "@/api/client";
import type { PublicSellerProfile, SellerTrackRecord } from "@/types/sellers";

export async function getSellers(realm?: "demo" | "real" | "all"): Promise<PublicSellerProfile[]> {
  const query = realm && realm !== "all" ? `?realm=${realm}` : "";
  const data = await fetchJson<{ sellers: PublicSellerProfile[] }>(
    `/api/sellers${query}`,
  );

  return data.sellers;
}

export async function getSellerProfile(
  businessId: string,
): Promise<PublicSellerProfile> {
  return fetchJson<PublicSellerProfile>(
    `/api/sellers/${encodeURIComponent(businessId)}/profile`,
  );
}

export async function getSellerTrackRecord(
  sellerId?: string,
): Promise<SellerTrackRecord> {
  const query = sellerId
    ? `?sellerId=${encodeURIComponent(sellerId)}`
    : "";

  return fetchJson<SellerTrackRecord>(
    `/api/seller/track-record${query}`,
  );
}
