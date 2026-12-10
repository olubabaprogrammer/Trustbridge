"use client";

import { useId, useState, type CSSProperties } from "react";
import { LeftArrow, RightArrow } from "@/components/landing/Icons";
import styles from "./LensCard.module.css";

const STEPS = [
  { number: "01", label: "Agree the work", fill: 33 },
  { number: "02", label: "Fund and build", fill: 67 },
  { number: "03", label: "Confirm or dispute", fill: 100 },
];

const METRICS = [
  { label: "Buyers", value: "2" },
  { label: "Sellers", value: "3" },
  { label: "Reviewer", value: "1" },
];

const RADIUS = 85.29;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function LensCard() {
  const [index, setIndex] = useState(0);
  const rawId = useId();
  const gradientId = `lens-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const step = STEPS[index];

  const previous = () => {
    setIndex((current) => (current + STEPS.length - 1) % STEPS.length);
  };

  const next = () => {
    setIndex((current) => (current + 1) % STEPS.length);
  };

  return (
    <aside className={styles.card} data-reveal="card">
      <div className={styles.header}>
        <p className={styles.title}>Demo snapshot</p>
        <div className={styles.rule} />
        <div className={styles.stepRow}>
          <div className={styles.stepGroup}>
            <span className={styles.index}>{step.number}</span>
            <span className={styles.item}>{step.label}</span>
          </div>
          <div className={styles.navButtons}>
            <button
              type="button"
              className={styles.navButton}
              onClick={previous}
              aria-label="Previous"
            >
              <LeftArrow className={styles.navIcon} />
            </button>
            <button
              type="button"
              className={styles.navButton}
              onClick={next}
              aria-label="Next"
            >
              <RightArrow className={styles.navIcon} />
            </button>
          </div>
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.visual}>
          <svg
            viewBox="0 0 175.694 175.694"
            className={styles.ringSvg}
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <linearGradient
                id={gradientId}
                gradientUnits="userSpaceOnUse"
                x1="87.8473"
                y1="0"
                x2="19.1388"
                y2="27.334"
                gradientTransform="rotate(90 87.847 87.847)"
              >
                <stop offset="0%" stopColor="var(--blue)" />
                <stop offset="100%" stopColor="var(--blue-deep)" />
              </linearGradient>
            </defs>

            <circle cx="87.847" cy="87.847" r="87.847" fill="var(--glass-button)" />
            <circle
              className={styles.ring}
              data-lens-ring
              data-ring-length={CIRCUMFERENCE}
              cx="87.847"
              cy="87.847"
              r={RADIUS}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth="5.12"
              strokeLinecap="butt"
              transform="rotate(-90 87.847 87.847)"
              style={
                {
                  "--ring-length": CIRCUMFERENCE,
                  "--ring-progress": step.fill,
                } as CSSProperties
              }
            />
          </svg>

          <div className={styles.ringCenter}>
            <span className={styles.ringValue}>{step.number}</span>
            <span className={styles.ringLabel}>Step {step.number} of 03</span>
          </div>
        </div>

        <dl className={styles.metrics}>
          {METRICS.map((metric) => (
            <div key={metric.label} className={styles.metricRow}>
              <dt className={styles.metricLabel}>{metric.label}</dt>
              <dd className={styles.metricValue}>{metric.value}</dd>
            </div>
          ))}
        </dl>

        <div className={styles.footerRow}>
          <p className={styles.ordersLine}>
            6 live demo orders · 6 historical orders
          </p>
          <span className={styles.tag}>Fictional demo data</span>
        </div>
      </div>
    </aside>
  );
}
