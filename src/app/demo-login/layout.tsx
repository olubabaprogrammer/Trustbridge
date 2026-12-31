import type { Metadata } from "next";

export const metadata: Metadata = { title: "Demo accounts" };

export default function Layout({ children }: LayoutProps<"/demo-login">) {
  return children;
}
