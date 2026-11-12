import {
  formatReconcileReport,
  reconcileStore,
} from "../src/server/reconcile";
import { demoStore } from "../src/server/store";

const violations = await reconcileStore(demoStore);

console.log(formatReconcileReport(violations));

if (violations.length > 0) {
  process.exitCode = 1;
}

await demoStore.close();
