import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Inquiries", template: "%s · TrustBridge" },
};

export default function Layout({ children }: LayoutProps<"/inquiries">) {
  return children;
}
