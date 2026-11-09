import type { SellerVerification } from "@/types";

export const verifications: SellerVerification[] = [
  {
    businessId: "biz_amara",
    checks: [
      {
        name: "identity",
        status: "demo_verified",
        checkedAt: "2026-05-06T10:00:00.000Z",
        explanation:
          "Demo check only. A real identity check would compare a government ID and a selfie.",
      },
      {
        name: "business_registration",
        status: "demo_verified",
        checkedAt: "2026-05-06T10:00:00.000Z",
        explanation:
          "Demo check only. A real check would compare a business-registry extract.",
      },
      {
        name: "phone",
        status: "demo_verified",
        checkedAt: "2026-05-06T10:00:00.000Z",
        explanation:
          "Demo check only. A real check would send a one-time code to the phone number.",
      },
    ],
  },
  {
    businessId: "biz_tunde",
    checks: [
      {
        name: "identity",
        status: "unverified",
        checkedAt: null,
        explanation:
          "Not checked in this demo. A real identity check would compare a government ID and a selfie.",
      },
      {
        name: "business_registration",
        status: "unverified",
        checkedAt: null,
        explanation:
          "Not checked in this demo. A real check would compare a business-registry extract.",
      },
      {
        name: "phone",
        status: "unverified",
        checkedAt: null,
        explanation:
          "Not checked in this demo. A real check would send a one-time code to the phone number.",
      },
    ],
  },
  {
    businessId: "biz_ngozi",
    checks: [
      {
        name: "identity",
        status: "demo_verified",
        checkedAt: "2026-10-06T10:00:00.000Z",
        explanation:
          "Demo check only. A real identity check would compare a government ID and a selfie.",
      },
      {
        name: "business_registration",
        status: "unverified",
        checkedAt: null,
        explanation:
          "Not checked in this demo. A real check would compare a business-registry extract.",
      },
      {
        name: "phone",
        status: "unverified",
        checkedAt: null,
        explanation:
          "Not checked in this demo. A real check would send a one-time code to the phone number.",
      },
    ],
  },
];
