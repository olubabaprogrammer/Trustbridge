import fs from "node:fs";
import path from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOTS = ["src/server", "src/app/api"];

function sourceFiles(root: string): string[] {
  const directory = path.join(process.cwd(), root);
  const files: string[] = [];

  function visit(current: string) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);

      if (entry.isDirectory()) {
        if (entry.name !== "__tests__" && entry.name !== "node_modules") {
          visit(fullPath);
        }
        continue;
      }

      if (
        /\.(ts|tsx)$/.test(entry.name) &&
        !/\.(test|spec)\.(ts|tsx)$/.test(entry.name)
      ) {
        files.push(fullPath);
      }
    }
  }

  visit(directory);
  return files;
}

function isDemoStoreTransaction(node: ts.CallExpression): boolean {
  const expression = node.expression;

  return (
    ts.isPropertyAccessExpression(expression) &&
    expression.name.text === "transaction" &&
    ts.isIdentifier(expression.expression) &&
    expression.expression.text === "demoStore"
  );
}

describe("transaction boundaries", () => {
  it("never reaches for the global store inside a transaction callback", () => {
    const violations: string[] = [];

    for (const root of ROOTS) {
      for (const filePath of sourceFiles(root)) {
        const source = fs.readFileSync(filePath, "utf8");
        const sourceFile = ts.createSourceFile(
          filePath,
          source,
          ts.ScriptTarget.Latest,
          true,
        );

        function scanForGlobalStore(node: ts.Node) {
          if (ts.isIdentifier(node) && node.text === "demoStore") {
            const position = sourceFile.getLineAndCharacterOfPosition(
              node.getStart(sourceFile),
            );
            violations.push(
              `${path.relative(process.cwd(), filePath)}:${position.line + 1}`,
            );
          }

          ts.forEachChild(node, scanForGlobalStore);
        }

        function visit(node: ts.Node) {
          if (ts.isCallExpression(node) && isDemoStoreTransaction(node)) {
            const callback = node.arguments[0];

            if (
              callback &&
              (ts.isArrowFunction(callback) ||
                ts.isFunctionExpression(callback))
            ) {
              scanForGlobalStore(callback.body);
            }
          }

          ts.forEachChild(node, visit);
        }

        visit(sourceFile);
      }
    }

    expect(violations).toEqual([]);
  });
});
