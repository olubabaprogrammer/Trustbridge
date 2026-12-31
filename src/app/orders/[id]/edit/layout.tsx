import type { Metadata } from "next";

export const metadata: Metadata = { title: "Edit agreement" };

export default function Layout({ children }: LayoutProps<"/orders/[id]/edit">) {
  return children;
}
