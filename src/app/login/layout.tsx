import type { Metadata } from "next";

export const metadata: Metadata = { title: "Log in" };

export default function Layout({ children }: LayoutProps<"/login">) {
  return children;
}
