import styles from "./Records.module.css";

export function Records() {
  return (
    <section id="records" className={styles.records}>
      <p className={styles.statement} data-reveal="records-statement">
        Shared records of work agreed, staged simulated funding, delivery
        confirmations, and neutral reviewer resolutions.
      </p>

      <div className={styles.right}>
        <p className={styles.body} data-reveal="records-text">
          Follow an order from agreement through simulated funding, evidence,
          approval and completion.
        </p>
        <p className={styles.body} data-reveal="records-text">
          All financial transactions, escrow holds, and verification badges are
          simulated portfolio data.
        </p>
      </div>
    </section>
  );
}
