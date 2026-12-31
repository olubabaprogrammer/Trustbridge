import type { Metadata } from "next";

export const metadata: Metadata = { title: "Seller track record" };

export default function Layout({ children }: LayoutProps<"/reviewer">) {
  return children;
}
