import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { Suspense } from "react";
import { AppFooter } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppHeaderFallback } from "@/components/layout/AppHeaderFallback";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "TrustBridge",
  description:
    "A verified commerce and protected-payment platform for small fashion businesses.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={archivo.variable}>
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
