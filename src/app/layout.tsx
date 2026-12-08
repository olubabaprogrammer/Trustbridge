import type { Metadata } from "next";
import { JetBrains_Mono, Silkscreen } from "next/font/google";
import { Suspense } from "react";
import { AppFooter } from "@/components/layout/AppFooter";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppHeaderFallback } from "@/components/layout/AppHeaderFallback";
import { BackgroundMediaLayer } from "@/components/layout/BackgroundMediaLayer";
import { PixelIrisSplash } from "@/components/layout/PixelIrisSplash";
import { CurrentUserProvider } from "@/components/providers/CurrentUserProvider";
import "./globals.css";

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const bubbleDot = Silkscreen({
  variable: "--font-bubbledot",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "TrustBridge",
  description:
    "A verified commerce and protected-payment platform for small fashion businesses.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jetbrainsMono.variable} ${bubbleDot.variable} dark`}
    >
      <body className="relative min-h-screen flex flex-col bg-black text-ink-900 font-sans antialiased overflow-x-hidden selection:bg-accent-orange selection:text-white">
        {/* 1. Fixed Background Media Layer */}
        <BackgroundMediaLayer />

        {/* 2. First load Pixel Iris Splash */}
        <PixelIrisSplash />

        {/* 3. App Shell (Nav & Pages in relative z-10) */}
        <CurrentUserProvider>
          <div className="relative z-10 flex min-h-screen flex-col">
            <Suspense fallback={<AppHeaderFallback />}>
              <AppHeader />
            </Suspense>
            <main className="flex-1 pb-16">{children}</main>
            <AppFooter />
          </div>
        </CurrentUserProvider>
      </body>
    </html>
  );
}
