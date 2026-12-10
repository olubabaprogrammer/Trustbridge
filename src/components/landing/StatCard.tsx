import Link from "next/link";
import { UpRightArrow } from "@/components/landing/Icons";
import styles from "./StatCard.module.css";

type StatCardProps = {
  number: string;
  title: string;
  text: string;
  labels: string[];
  link: { href: string; label: string };
  blue?: boolean;
};

export function StatCard({
  number,
  title,
  text,
  labels,
  link,
  blue = false,
}: StatCardProps) {
  const gradientId = `stat-gradient-${number}`;

  return (
    <article
      className={`${styles.wrapper} ${blue ? styles.blue : styles.light}`}
    >
      <svg
        className={styles.background}
        viewBox="0 0 448 403"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient
            id={gradientId}
            gradientUnits="userSpaceOnUse"
            x1="224"
            y1="0"
            x2={blue ? "253.204" : "224"}
            y2={blue ? "400.872" : "403"}
          >
            <stop
              offset="0%"
              stopColor={blue ? "var(--blue)" : "var(--card-top)"}
            />
            <stop
              offset="100%"
              stopColor={blue ? "var(--blue-pale)" : "var(--card-bottom)"}
            />
          </linearGradient>
        </defs>
        <path
          d="M0 28C0 12.536 12.536 0 28 0H345.455C352.252 0 358.817 2.472 363.925 6.956L438.47 72.386C444.527 77.702 448 85.37 448 93.43V375C448 390.464 435.464 403 420 403H102.545C95.748 403 89.183 400.528 84.075 396.044L9.53 330.614C3.473 325.298 0 317.63 0 309.57V28Z"
          fill={`url(#${gradientId})`}
        />
      </svg>

      <span className={styles.value}>{number}</span>
      <h3 className={styles.title}>{title}</h3>
      <p className={styles.text}>{text}</p>

      {labels.length > 0 ? (
        <div className={styles.labels}>
          {labels.map((label) => (
            <p key={label} className={styles.label}>
              {label}
            </p>
          ))}
        </div>
      ) : null}

      <Link href={link.href} className={styles.link}>
        <span>{link.label}</span>
        <UpRightArrow className={styles.linkIcon} />
      </Link>

      <span className={styles.index} aria-hidden="true">
        {number}
      </span>
    </article>
  );
}
