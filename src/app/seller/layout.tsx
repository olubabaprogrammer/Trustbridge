import type { Metadata } from "next";

export const metadata: Metadata = { title: "Track record" };

export default function Layout({ children }: LayoutProps<"/seller">) {
  return children;
}
