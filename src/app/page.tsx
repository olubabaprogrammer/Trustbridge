import { Clarity } from "@/components/landing/Clarity";
import { Hero } from "@/components/landing/Hero";
import { LandingIntro } from "@/components/landing/LandingIntro";
import { LandingReveals } from "@/components/landing/LandingReveals";
import { LandingTheme } from "@/components/landing/LandingTheme";
import { Records } from "@/components/landing/Records";

export default function HomePage() {
  return (
    <>
      <LandingIntro />
      <LandingTheme />
      <LandingReveals />
      <Hero />
      <Clarity />
      <Records />
    </>
  );
}
