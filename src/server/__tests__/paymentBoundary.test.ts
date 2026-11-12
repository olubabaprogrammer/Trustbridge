import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const orderRoots = [
  "src/domain",
  "src/app/api/orders",
  "src/components/orders",
  "src/server/orderAccess.ts",
  "src/server/orderDrafts.ts",
];

const providerSpecificPatterns = [
  /@\/server\/payments\/simulatedProvider/,
  /@\/server\/payments\/webhook/,
  /@\/server\/payments\/config/,
  /@\/server\/payments\/ledger/,
  /@\/server\/payments\/paymentEvents/,
  /@\/server\/paymentWebhook/,
  /node:crypto/,
];

function collectFiles(entry: string): string[] {
  if (!fs.existsSync(entry)) {
    return [];
  }

  const stat = fs.statSync(entry);

  if (stat.isFile()) {
    return [entry];
  }

  return fs
    .readdirSync(entry)
    .flatMap((name) => collectFiles(path.join(entry, name)));
}

describe("payment boundary", () => {
  it("keeps provider-specific imports out of order and state-machine code", async () => {
    const violations: string[] = [];

    for (const root of orderRoots) {
      for (const file of collectFiles(root)) {
        if (!file.endsWith(".ts") && !file.endsWith(".tsx")) {
          continue;
        }

        const source = fs.readFileSync(file, "utf8");

        for (const pattern of providerSpecificPatterns) {
          if (pattern.test(source)) {
            violations.push(`${file} matches ${pattern}`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it("fund and event routes use the payment provider interface only", async () => {
    const fundRoute = fs.readFileSync(
      "src/app/api/orders/[id]/fund/route.ts",
      "utf8",
    );
    const eventsRoute = fs.readFileSync(
      "src/app/api/payments/events/route.ts",
      "utf8",
    );

    expect(fundRoute).toContain('from "@/server/payments"');
    expect(fundRoute).toContain("paymentProvider.createFundingPayment");
    expect(fundRoute).not.toContain("simulatedProvider");

    expect(eventsRoute).toContain('from "@/server/payments"');
    expect(eventsRoute).toContain("paymentProvider.receiveEvent");
    expect(eventsRoute).not.toContain("simulatedProvider");
  });
});
