import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "./CutCard.module.css";

/** The landing page's cut-corner card. Mint is for the one thing that leads. */
export function CutCard({
  tone = "light",
  className,
  children,
}: {
  tone?: "light" | "mint";
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "block min-h-[208px] p-6 pr-20 lg:min-h-[232px] lg:p-8 lg:pr-32",
        styles.card,
        tone === "mint" && styles.mint,
        className,
      )}
    >
      <span aria-hidden="true" className={styles.shape} />
      {children}
    </span>
  );
}
