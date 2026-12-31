import type { Metadata } from "next";
import { Geist, Instrument_Serif } from "next/font/google";
import { Suspense } from "react";
import { AppFooter } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppHeaderFallback } from "@/components/layout/AppHeaderFallback";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-geist",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  variable: "--font-instrument-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "TrustBridge", template: "%s · TrustBridge" },
  description:
    "A verified commerce and protected-payment platform for small fashion businesses.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${instrumentSerif.variable}`}>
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
