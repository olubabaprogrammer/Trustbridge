import type { Metadata } from "next";
import { Suspense } from "react";
import { AppFooter } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppHeaderFallback } from "@/components/layout/AppHeaderFallback";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "TrustBridge",
  description:
    "A verified commerce and protected-payment platform for small fashion businesses.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <CurrentUserProvider>
          <div>
            <Suspense fallback={<AppHeaderFallback />}>
              <AppHeader />
            </Suspense>
            <main>{children}</main>
            <AppFooter />
          </div>
        </CurrentUserProvider>
      </body>
    </html>
  );
}
