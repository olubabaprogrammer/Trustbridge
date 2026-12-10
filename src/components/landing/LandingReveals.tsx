"use client";

import { useEffect } from "react";
import gsap from "gsap";

type Cleanup = () => void;

export function LandingReveals() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.motion = "on";

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const cleanups: Cleanup[] = [];

    const context = gsap.context(() => {
      const clarity = document.getElementById("clarity");
      const records = document.getElementById("records");

      if (clarity) {
        const headline = clarity.querySelector(
          '[data-reveal="clarity-headline"]',
        );
        const right = clarity.querySelector('[data-reveal="clarity-text"]');
        const cards = Array.from(
          clarity.querySelectorAll<HTMLElement>(
            '[data-reveal="clarity-card"]',
          ),
        );

        let played = false;

        const play = () => {
          if (played) {
            return;
          }
          played = true;

          if (reducedMotion) {
            gsap.to([headline, right, ...cards].filter(Boolean), {
              opacity: 1,
              duration: 0.4,
              ease: "power1.out",
            });
            return;
          }

          if (headline) {
            gsap.set(headline, { opacity: 1 });
          }

          const timeline = gsap.timeline();

          if (headline) {
            const lines = Array.from(
              headline.querySelectorAll<HTMLElement>("[data-line]"),
            );

            lines.forEach((line) => {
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
                0,
              );
            });
          }

          if (right) {
            timeline.fromTo(
              right,
              { opacity: 0, filter: "blur(10px)" },
              {
                opacity: 1,
                filter: "blur(0px)",
                duration: 0.6,
                ease: "power2.out",
                clearProps: "filter",
              },
              0.45,
            );
          }

          const onScreen = cards.filter(
            (card) => card.getBoundingClientRect().top < window.innerHeight,
          );
          const belowFold = cards.filter((card) => !onScreen.includes(card));

          onScreen.forEach((card, index) => {
            timeline.fromTo(
              card,
              { opacity: 0, y: 40 },
              {
                opacity: 1,
                y: 0,
                duration: 0.7,
                ease: "power2.out",
                clearProps: "transform",
              },
              0.6 + index * 0.2,
            );
          });

          belowFold.forEach((card) => {
            const observer = new IntersectionObserver(
              (entries) => {
                entries.forEach((entry) => {
                  if (!entry.isIntersecting) {
                    return;
                  }
                  observer.disconnect();
                  gsap.fromTo(
                    card,
                    { opacity: 0, y: 40 },
                    {
                      opacity: 1,
                      y: 0,
                      duration: 0.7,
                      ease: "power2.out",
                      clearProps: "transform",
                    },
                  );
                });
              },
              { threshold: 0.2 },
            );
            observer.observe(card);
            cleanups.push(() => observer.disconnect());
          });
        };

        let frame = 0;

        const check = () => {
          frame = 0;
          if (
            clarity.getBoundingClientRect().top <=
            window.innerHeight * 0.1
          ) {
            play();
          }
        };

        const schedule = () => {
          if (frame === 0) {
            frame = requestAnimationFrame(check);
          }
        };

        check();

        if (!played) {
          window.addEventListener("scroll", schedule, { passive: true });
          window.addEventListener("resize", schedule);
        }

        cleanups.push(() => {
          if (frame !== 0) {
            cancelAnimationFrame(frame);
          }
          window.removeEventListener("scroll", schedule);
          window.removeEventListener("resize", schedule);
        });
      }

      if (records) {
        const statement = records.querySelector(
          '[data-reveal="records-statement"]',
        );
        const paragraphs = Array.from(
          records.querySelectorAll<HTMLElement>('[data-reveal="records-text"]'),
        );

        const play = () => {
          if (reducedMotion) {
            gsap.to([statement, ...paragraphs].filter(Boolean), {
              opacity: 1,
              duration: 0.4,
              ease: "power1.out",
            });
            return;
          }

          const timeline = gsap.timeline();

          if (statement) {
            timeline.fromTo(
              statement,
              { opacity: 0, filter: "blur(10px)" },
              {
                opacity: 1,
                filter: "blur(0px)",
                duration: 0.8,
                ease: "power2.out",
                clearProps: "filter",
              },
              0,
            );
          }

          paragraphs.forEach((paragraph, index) => {
            timeline.fromTo(
              paragraph,
              { opacity: 0, filter: "blur(10px)" },
              {
                opacity: 1,
                filter: "blur(0px)",
                duration: 0.6,
                ease: "power2.out",
                clearProps: "filter",
              },
              0.8 + index * 0.15,
            );
          });
        };

        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) {
                return;
              }
              observer.disconnect();
              play();
            });
          },
          { threshold: 0.25 },
        );
        observer.observe(records);
        cleanups.push(() => observer.disconnect());
      }
    });

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      context.revert();
      delete root.dataset.motion;
    };
  }, []);

  return null;
}
