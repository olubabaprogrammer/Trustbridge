import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Sellers", template: "%s · TrustBridge" },
};

export default function Layout({ children }: LayoutProps<"/sellers">) {
  return children;
}
