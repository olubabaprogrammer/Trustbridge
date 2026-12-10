"use client";

import { useEffect } from "react";

export function LandingTheme() {
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;

    const update = () => {
      frame = 0;
      const section = document.getElementById("clarity");
      if (!section) {
        return;
      }

      const light =
        section.getBoundingClientRect().top <= window.innerHeight * 0.1;
      root.dataset.navTheme = light ? "light" : "dark";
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
      delete root.dataset.navTheme;
    };
  }, []);

  return null;
}
