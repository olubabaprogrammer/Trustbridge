import type { User } from "@/types";

const demoUsers: Omit<User, "realm">[] = [
  {
    id: "usr_seller_amara",
    fullName: "Amara Okafor",
    email: "amara@amarathreads.example",
    role: "seller",
    businessId: "biz_amara",
    createdAt: "2025-11-03T08:30:00.000Z",
  },
  {
    id: "usr_seller_tunde",
    fullName: "Tunde Balogun",
    email: "tunde@tundestudio.example",
    role: "seller",
    businessId: "biz_tunde",
    createdAt: "2025-08-19T10:00:00.000Z",
  },
  {
    id: "usr_buyer_chiamaka",
    fullName: "Chiamaka Eze",
    email: "chiamaka.eze@example.com",
    role: "buyer",
    businessId: null,
    createdAt: "2026-01-14T14:20:00.000Z",
  },
  {
    id: "usr_buyer_david",
    fullName: "David Adeyemi",
    email: "david.adeyemi@example.com",
    role: "buyer",
    businessId: null,
    createdAt: "2025-12-02T09:45:00.000Z",
  },
  {
    id: "usr_seller_ngozi",
    fullName: "Ngozi Nwosu",
    email: "ngozi@ngoziatelier.example",
    role: "seller",
    businessId: "biz_ngozi",
    createdAt: "2026-09-06T10:00:00.000Z",
  },
  {
    id: "usr_reviewer_kemi",
    fullName: "Kemi Lawal",
    email: "kemi@trustbridge.example",
    role: "reviewer",
    businessId: null,
    createdAt: "2025-07-01T07:00:00.000Z",
  },
];

export const users: User[] = demoUsers.map((user) => ({
  ...user,
  realm: "demo",
}));
