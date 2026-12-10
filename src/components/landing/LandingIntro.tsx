"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { useScenePictures } from "@/lib/useScenePictures";
import { Preloader, type PreloaderHandle } from "./Preloader";
import { Scene } from "./Scene";

const SESSION_KEY = "tb-intro-seen";

function readIntroSeen(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroSeen(): void {
  try {
    sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    // Storage can be unavailable; the intro still plays.
  }
}

export function LandingIntro() {
  const pictures = useScenePictures();
  const sceneRef = useRef<HTMLDivElement>(null);
  const preloaderRef = useRef<PreloaderHandle>(null);

  const [ready, setReady] = useState(false);
  const [wiped, setWiped] = useState(false);
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [fallbackState, setFallbackState] = useState(false);
  const [revealTick, setRevealTick] = useState(0);
  const [mode] = useState<"intro" | "skip">(() => {
    if (typeof window === "undefined") {
      return "intro";
    }
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const seen = readIntroSeen();
    const forced = new URLSearchParams(window.location.search).has("intro");
    return reduced || (seen && !forced) ? "skip" : "intro";
  });

  const revealRef = useRef(false);
  const startedRevealRef = useRef(false);
  const finishedRef = useRef(false);
  const introCtxRef = useRef<{ revert: () => void } | null>(null);
  const savedRef = useRef<{
    overflow: string;
    scrollRestoration: ScrollRestoration;
  } | null>(null);

  const restoreScroll = useCallback(() => {
    const root = document.documentElement;
    const saved = savedRef.current;
    root.style.overflow = saved?.overflow ?? "";
    if (saved) {
      history.scrollRestoration = saved.scrollRestoration;
    }
  }, []);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) {
      return;
    }
    finishedRef.current = true;
    const root = document.documentElement;
    root.dataset.intro = "done";
    delete root.dataset.headerActive;
    setPreloaderDone(true);
    markIntroSeen();
    restoreScroll();
  }, [restoreScroll]);

  const handleWiped = useCallback(() => {
    setWiped(true);
  }, []);

  const handleFallback = useCallback((error: unknown) => {
    if (finishedRef.current) {
      return;
    }
    console.error("Landing intro fallback:", error);
    revealRef.current = true;
    if (introCtxRef.current) {
      introCtxRef.current.revert();
      introCtxRef.current = null;
    }
    setFallbackState(true);
    setRevealTick((tick) => tick + 1);
    setReady(true);
  }, []);

  // Initial pending state, applied before paint.
  useLayoutEffect(() => {
    const root = document.documentElement;

    if (mode === "skip") {
      revealRef.current = true;
    }

    root.dataset.intro = "pending";
    savedRef.current = {
      overflow: root.style.overflow,
      scrollRestoration: history.scrollRestoration,
    };
    root.style.overflow = "hidden";
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    const scene = sceneRef.current;
    if (scene) {
      scene.style.setProperty("--sun", "0");
      scene.style.opacity = "0";
    }

    return () => {
      if (!finishedRef.current) {
        restoreScroll();
        delete root.dataset.intro;
        delete root.dataset.headerActive;
      }
    };
  }, [restoreScroll, mode]);

  // "ready" = day picture decoded AND the three font faces loaded.
  useEffect(() => {
    if (pictures.status === "error") {
      const timer = window.setTimeout(() => {
        handleFallback(new Error("The scene pictures failed to load."));
      }, 0);
      return () => window.clearTimeout(timer);
    }

    if (pictures.status !== "ready" || !pictures.dayUrl) {
      return;
    }

    const dayUrl = pictures.dayUrl;
    let cancelled = false;

    const run = async () => {
      try {
        const image = new Image();
        image.src = dayUrl;
        await image.decode();
        await Promise.all([
          document.fonts.load('400 1em "Geist"'),
          document.fonts.load('500 1em "Geist"'),
          document.fonts.load('italic 400 1em "Instrument Serif"'),
        ]);
        if (!cancelled) {
          setReady(true);
        }
      } catch (error) {
        if (!cancelled) {
          handleFallback(error);
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [pictures.status, pictures.dayUrl, handleFallback]);

  const showPreloader =
    mode === "intro" &&
    pictures.status === "ready" &&
    Boolean(pictures.nightBitmap) &&
    !preloaderDone &&
    !fallbackState;

  // Fade the Scene in when the night bitmap is ready and the preloader starts.
  useEffect(() => {
    if (!showPreloader) {
      return;
    }
    const scene = sceneRef.current;
    if (!scene) {
      return;
    }
    gsap.to(scene, { opacity: 1, duration: 0.6, ease: "power1.out" });
  }, [showPreloader]);

  // Reduced motion / already seen / failure: reveal like reduced motion.
  useEffect(() => {
    if (!ready || !revealRef.current || startedRevealRef.current) {
      return;
    }
    startedRevealRef.current = true;

    const scene = sceneRef.current;
    if (scene) {
      scene.style.setProperty("--sun", "1");
      scene.style.opacity = "1";
    }

    const ring = document.querySelector<SVGCircleElement>("[data-lens-ring]");
    if (ring) {
      ring.style.setProperty("--ring-progress", "33");
    }

    document.documentElement.dataset.headerActive = "true";

    const context = gsap.context(() => {
      gsap.to(
        '[data-reveal]:not([data-reveal^="clarity"]):not([data-reveal^="records"])',
        {
          opacity: 1,
          duration: 0.4,
          ease: "power1.out",
          onComplete: finishIntro,
        },
      );
    });

    return () => context.revert();
  }, [ready, revealTick, finishIntro]);

  // The intro timeline. Runs once, keyed only on "wiped".
  useEffect(() => {
    if (!wiped) {
      return;
    }

    const root = document.documentElement;
    const scene = sceneRef.current;

    const context = gsap.context(() => {
      const timeline = gsap.timeline();
      const counter = document.querySelector("[data-preloader-counter]");
      const hint = document.querySelector("[data-preloader-hint]");

      if (counter || hint) {
        timeline.to(
          [counter, hint].filter(Boolean),
          { opacity: 0, duration: 0.35, ease: "power1.in" },
          0,
        );
      }

      const nav = document.querySelector('[data-reveal="nav"]');
      const banner = document.querySelector('[data-reveal="banner"]');

      const delayed = [
        document.querySelector('[data-reveal="eyebrow"]'),
        document.querySelector('[data-reveal="lead"]'),
        document.querySelector('[data-reveal="demo"]'),
        document.querySelector('[data-reveal="card"]'),
        document.querySelector('[data-reveal="discover"]'),
      ].filter(Boolean);

      if (delayed.length) {
        timeline.set(delayed, { opacity: 0 }, 0);
      }

      timeline.call(
        () => {
          root.dataset.headerActive = "true";
        },
        undefined,
        0.2,
      );

      if (nav || banner) {
        timeline.fromTo(
          [nav, banner].filter(Boolean),
          { opacity: 0, filter: "blur(8px)" },
          {
            opacity: 1,
            filter: "blur(0px)",
            duration: 0.5,
            ease: "power2.out",
            clearProps: "filter",
          },
          0.2,
        );
      }

      timeline.call(
        () => {
          preloaderRef.current?.expand();
        },
        undefined,
        0.3,
      );

      const h1 = document.querySelector("h1");
      if (h1) {
        timeline.set(h1, { opacity: 1 }, 0.75);
        h1.querySelectorAll("[data-line]").forEach((line) => {
          timeline.from(
            line.querySelectorAll("[data-char]"),
            {
              opacity: 0,
              filter: "blur(18px)",
              xPercent: -30,
              duration: 0.8,
              ease: "power2.out",
              stagger: 0.035,
              clearProps: "filter,transform",
            },
            0.75,
          );
        });
      }

      const eyebrow = document.querySelector('[data-reveal="eyebrow"]');
      const lead = document.querySelector('[data-reveal="lead"]');
      if (eyebrow || lead) {
        timeline.fromTo(
          [eyebrow, lead].filter(Boolean),
          { opacity: 0, filter: "blur(10px)" },
          {
            opacity: 1,
            filter: "blur(0px)",
            duration: 0.6,
            ease: "power2.out",
            clearProps: "filter",
          },
          1.3,
        );
      }

      const demo = document.querySelector('[data-reveal="demo"]');
      if (demo) {
        timeline.fromTo(
          demo,
          { opacity: 0, filter: "blur(10px)" },
          {
            opacity: 1,
            filter: "blur(0px)",
            duration: 0.6,
            ease: "power2.out",
            clearProps: "filter",
          },
          1.5,
        );
      }

      const glow = document.querySelector("[data-glow]");
      if (glow) {
        timeline.to(
          glow,
          { opacity: 1, duration: 0.45, ease: "power1.out" },
          1.6,
        );
        timeline.to(
          glow,
          { opacity: 0, duration: 0.9, ease: "power1.inOut" },
          2.05,
        );
      }

      if (scene) {
        timeline.to(
          scene,
          { "--sun": 1, duration: 1.1, ease: "power2.inOut" },
          1.75,
        );
      }

      const card = document.querySelector('[data-reveal="card"]');
      if (card) {
        timeline.fromTo(
          card,
          { opacity: 0, filter: "blur(10px)", yPercent: 6 },
          {
            opacity: 1,
            filter: "blur(0px)",
            yPercent: 0,
            duration: 0.7,
            ease: "power2.out",
            clearProps: "filter,transform",
          },
          1.9,
        );
      }

      const discover = document.querySelector('[data-reveal="discover"]');
      if (discover) {
        timeline.fromTo(
          discover,
          { opacity: 0, filter: "blur(10px)" },
          {
            opacity: 1,
            filter: "blur(0px)",
            duration: 0.6,
            ease: "power2.out",
            clearProps: "filter",
          },
          1.95,
        );
      }

      const ring = document.querySelector<SVGCircleElement>(
        "[data-lens-ring]",
      );
      if (ring) {
        ring.setAttribute("data-ring-animating", "true");
        gsap.set(ring, { "--ring-progress": 0 });
        timeline.fromTo(
          ring,
          { "--ring-progress": 0 },
          {
            "--ring-progress": 33,
            duration: 1.2,
            ease: "power2.out",
            onComplete: () => ring.removeAttribute("data-ring-animating"),
          },
          2.1,
        );
      }
    });

    introCtxRef.current = context;

    return () => {
      context.revert();
      if (introCtxRef.current === context) {
        introCtxRef.current = null;
      }
    };
  }, [wiped]);

  return (
    <>
      <Scene pictures={pictures} sceneRef={sceneRef} />
      {showPreloader && pictures.nightBitmap ? (
        <Preloader
          ref={preloaderRef}
          nightBitmap={pictures.nightBitmap}
          ready={ready}
          onWiped={handleWiped}
          onExpandComplete={finishIntro}
          onError={handleFallback}
        />
      ) : null}
    </>
  );
}
