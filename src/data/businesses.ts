import type { Business } from "@/types";

const demoBusinesses: Omit<Business, "realm">[] = [
  {
    id: "biz_amara",
    ownerId: "usr_seller_amara",
    name: "Amara Threads",
    category: "fashion",
    description:
      "Made-to-order womenswear and occasion pieces, cut and finished in Lagos.",
    location: "Lagos, Nigeria",
  },
  {
    id: "biz_tunde",
    ownerId: "usr_seller_tunde",
    name: "Tunde Studio",
    category: "fashion",
    description:
      "Bespoke menswear and bridal party attire with a focus on hand finishing.",
    location: "Abuja, Nigeria",
  },
  {
    id: "biz_ngozi",
    ownerId: "usr_seller_ngozi",
    name: "Ngozi Atelier",
    category: "fashion",
    description:
      "New made-to-order womenswear studio focused on modern occasion pieces.",
    location: "Enugu, Nigeria",
  },
];

export const businesses: Business[] = demoBusinesses.map((business) => ({
  ...business,
  realm: "demo",
}));
