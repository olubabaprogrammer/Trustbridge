"use client";

import { useEffect, useRef, useState } from "react";

type CountUpProps = {
  value: number;
  duration?: number;
  className?: string;
};

/**
 * JS port of cubic-bezier(.19, 1, .22, 1).
 */
function createBezierEasing(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;

  return (x: number) => {
    let low = 0;
    let high = 1;
    let t = x;

    for (let i = 0; i < 28; i += 1) {
      const currentX = sampleX(t);

      if (Math.abs(currentX - x) < 1e-6) {
        break;
      }

      if (currentX < x) {
        low = t;
      } else {
        high = t;
      }

      t = (low + high) / 2;
    }

    return sampleY(t);
  };
}

const ease = createBezierEasing(0.19, 1, 0.22, 1);

/**
 * Counts up to `value` the first time it becomes visible.
 */
export function CountUp({ value, duration = 1600, className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reducedMotion) {
      const id = requestAnimationFrame(() => setDisplay(value));
      return () => cancelAnimationFrame(id);
    }

    let frame = 0;
    let started = false;
    let startedAt: number | null = null;

    const tick = (now: number) => {
      if (startedAt === null) {
        startedAt = now;
      }

      const progress = Math.min(1, (now - startedAt) / duration);
      setDisplay(Math.round(ease(progress) * value));

      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || started) {
          return;
        }

        started = true;
        observer.disconnect();
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, duration]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
}
