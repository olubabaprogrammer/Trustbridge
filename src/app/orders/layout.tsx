import type { Metadata } from "next";

export const metadata: Metadata = {
  // A nested layout drops the parent template unless it repeats it.
  title: { default: "Orders", template: "%s · TrustBridge" },
};

export default function Layout({ children }: LayoutProps<"/orders">) {
  return children;
}
