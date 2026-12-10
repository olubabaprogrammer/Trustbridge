import styles from "./AppFooter.module.css";

export function AppFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.text}>
          TrustBridge portfolio demo. All data is mock data.
        </p>
        <p className={styles.text}>Simulated payment, no real money.</p>
      </div>
    </footer>
  );
}
