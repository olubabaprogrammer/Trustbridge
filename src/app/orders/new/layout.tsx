import type { Metadata } from "next";

export const metadata: Metadata = { title: "New order agreement" };

export default function Layout({ children }: LayoutProps<"/orders/new">) {
  return children;
}
