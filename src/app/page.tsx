import type { CSSProperties } from "react";
import { Clarity } from "@/components/landing/Clarity";
import { Hero } from "@/components/landing/Hero";
import { LandingReveals } from "@/components/landing/LandingReveals";
import { LandingTheme } from "@/components/landing/LandingTheme";
import { Records } from "@/components/landing/Records";
import { Scene } from "@/components/landing/Scene";

export default function HomePage() {
  return (
    <>
      <Scene style={{ "--sun": 1 } as CSSProperties} />
      <LandingTheme />
      <LandingReveals />
      <Hero />
      <Clarity />
      <Records />
    </>
  );
}
