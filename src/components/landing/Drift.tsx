"use client";

import { useEffect, useRef, type ReactNode } from "react";

type DriftProps = {
  children: ReactNode;
  className?: string;
  strength?: number;
  scale?: number;
};

/**
 * Scales its child slightly and translates it based on its position relative
 * to the viewport. Disabled when the user prefers reduced motion.
 */
export function Drift({
  children,
  className,
  strength = 24,
  scale = 1.12,
}: DriftProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reducedMotion) {
      return;
    }

    let frame = 0;

    const update = () => {
      frame = 0;

      const rect = element.getBoundingClientRect();
      const elementCenter = rect.top + rect.height / 2;
      const viewportCenter = window.innerHeight / 2;
      const ratio = (elementCenter - viewportCenter) / window.innerHeight;
      const translateY = -ratio * strength;

      element.style.transform = `translate3d(0, ${translateY}px, 0) scale(${scale})`;
    };

    const schedule = () => {
      if (frame === 0) {
        frame = requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      if (frame !== 0) {
        cancelAnimationFrame(frame);
      }
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [strength, scale]);

  return (
    <div ref={ref} className={className} style={{ willChange: "transform" }}>
      {children}
    </div>
  );
}
