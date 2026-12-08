"use client";

import { useEffect, useRef, useState } from "react";

export function PixelIrisSplash({ onComplete }: { onComplete?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    // Only run on the first load of a session
    if (typeof window === "undefined") return;
    const hasSeenSplash = sessionStorage.getItem("trustbridge_splash_seen");
    if (hasSeenSplash) {
      onComplete?.();
      return;
    }

    setVisible(true);

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReducedMotion) {
      const timeout = setTimeout(() => {
        sessionStorage.setItem("trustbridge_splash_seen", "1");
        setVisible(false);
        onComplete?.();
      }, 200);
      return () => clearTimeout(timeout);
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const maxRadius = Math.sqrt(width * width + height * height) / 2;
    const blockSize = 10;
    const duration = 1800; // ms

    // Pre-generate 360 ring blocks
    const ring360 = Array.from({ length: 360 }, (_, i) => {
      const baseAngle = (2 * Math.PI * i) / 360;
      const angleJitter = (Math.random() - 0.5) * 0.02; // ±0.01
      const offsetFactor = 0.85 + Math.random() * 0.3; // 0.85 to 1.15
      return { angle: baseAngle + angleJitter, offsetFactor };
    });

    // Pre-generate 180 outer ring blocks
    const ring180 = Array.from({ length: 180 }, (_, i) => {
      const baseAngle = (2 * Math.PI * i) / 180;
      const angleJitter = (Math.random() - 0.5) * 0.03;
      const offsetFactor = 0.92 + Math.random() * 0.12; // 0.92 to 1.04
      return { angle: baseAngle + angleJitter, offsetFactor };
    });

    const startTime = performance.now();

    function render(now: number) {
      if (!ctx) return;
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Easing: ease-out cubic 1 - (1 - t)^3
      const ease = 1 - Math.pow(1 - t, 3);
      const currentRadius = ease * maxRadius;

      // Reset composite operation to draw black base
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, width, height);

      // Punch out expanding hole
      ctx.globalCompositeOperation = "destination-out";

      // 1. Core filled circle
      const innerCoreRadius = Math.max(0, currentRadius - blockSize * 2);
      if (innerCoreRadius > 0) {
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, innerCoreRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Punch 360 square blocks
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < 360; i++) {
        const item = ring360[i];
        const r = currentRadius * item.offsetFactor;
        const x = width / 2 + Math.cos(item.angle) * r - blockSize / 2;
        const y = height / 2 + Math.sin(item.angle) * r - blockSize / 2;
        ctx.fillRect(x, y, blockSize, blockSize);
      }

      // 3. Second ring of 180 blocks (80% size)
      const bSize2 = blockSize * 0.8;
      for (let i = 0; i < 180; i++) {
        const item = ring180[i];
        const r = currentRadius * item.offsetFactor;
        const x = width / 2 + Math.cos(item.angle) * r - bSize2 / 2;
        const y = height / 2 + Math.sin(item.angle) * r - bSize2 / 2;
        ctx.fillRect(x, y, bSize2, bSize2);
      }

      if (t < 1) {
        animId = requestAnimationFrame(render);
      } else {
        // Animation finished: fade overlay to 0 over 400ms
        setFading(true);
        setTimeout(() => {
          sessionStorage.setItem("trustbridge_splash_seen", "1");
          setVisible(false);
          onComplete?.();
        }, 400);
      }
    }

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
    };
  }, [onComplete]);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-transparent transition-opacity duration-400 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100 pointer-events-auto"
      }`}
      onClick={() => {
        // Skippable on click
        sessionStorage.setItem("trustbridge_splash_seen", "1");
        setVisible(false);
        onComplete?.();
      }}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
