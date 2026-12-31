import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Disputes", template: "%s · TrustBridge" },
};

export default function Layout({ children }: LayoutProps<"/disputes">) {
  return children;
}
