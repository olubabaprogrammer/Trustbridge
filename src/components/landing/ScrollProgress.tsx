"use client";

import { useEffect, useRef } from "react";

/**
 * 2px progress bar. Its horizontal scale follows page scroll progress and is
 * updated inside requestAnimationFrame. Rendered absolutely so it sits flush
 * under the sticky header that mounts it.
 */
export function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reducedMotion) {
      return;
    }

    let frame = 0;

    const update = () => {
      frame = 0;

      const element = barRef.current;
      if (!element) {
        return;
      }

      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress =
        scrollable > 0
          ? Math.min(1, Math.max(0, window.scrollY / scrollable))
          : 0;

      element.style.transform = `scaleX(${progress})`;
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
  }, []);

  return (
    <div
      ref={barRef}
      aria-hidden="true"
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        width: "100%",
        height: 2,
        transform: "scaleX(0)",
        transformOrigin: "0 50%",
        background: "var(--color-ink, #0f1412)",
        zIndex: 10,
        pointerEvents: "none",
      }}
    />
  );
}
