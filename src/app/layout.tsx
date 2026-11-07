import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { AppFooter } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppHeaderFallback } from "@/components/layout/AppHeaderFallback";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TrustBridge",
  description:
    "A verified commerce and protected-payment platform for small fashion businesses.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="flex min-h-screen flex-col bg-canvas text-ink-900">
        <CurrentUserProvider>
          <Suspense fallback={<AppHeaderFallback />}>
            <AppHeader />
          </Suspense>
          <main className="flex-1 py-8 sm:py-10">{children}</main>
          <AppFooter />
        </CurrentUserProvider>
      </body>
    </html>
  );
}
