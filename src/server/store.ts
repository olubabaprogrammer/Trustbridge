import fs from "node:fs";
import path from "node:path";

import { auditLogsByOrderId } from "@/data/auditLogs";
import { orders as seedOrders } from "@/data/orders";
import { users as seedUsers } from "@/data/users";
import type { Order, User } from "@/types";

// MOVE TO BACKEND (replaced by the database in Block 9): this in-memory store
// with JSON persistence is a temporary stand-in for Prisma + SQLite.

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");
const STORE_VERSION = 1;

export type DemoStoreData = {
  version: number;
  users: User[];
  orders: Order[];
};

export type DemoStore = {
  getUsers: () => User[];
  getOrders: () => Order[];
  getOrder: (id: string) => Order | null;
  createOrder: (order: Order) => Order;
  updateOrder: (order: Order) => Order;
  reset: () => void;
  getFilePath: () => string;
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function buildSeedData(): DemoStoreData {
  return {
    version: STORE_VERSION,
    users: clone(seedUsers),
    orders: seedOrders.map((order) => ({
      ...clone(order),
      auditLog: clone(auditLogsByOrderId[order.id] ?? []),
    })),
  };
}

function isStoreData(value: unknown): value is DemoStoreData {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const data = value as Partial<DemoStoreData>;

  return (
    data.version === STORE_VERSION &&
    Array.isArray(data.users) &&
    Array.isArray(data.orders)
  );
}

function writeData(filePath: string, data: DemoStoreData): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function readData(filePath: string): DemoStoreData {
  if (fs.existsSync(filePath)) {
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));

      if (isStoreData(parsed)) {
        return parsed;
      }
    } catch {
      // A broken demo file is reseeded below.
    }
  }

  const seed = buildSeedData();
  writeData(filePath, seed);

  return seed;
}

export function createDemoStore(filePath: string = DATA_FILE): DemoStore {
  let data = readData(filePath);

  function persist(): void {
    writeData(filePath, data);
  }

  return {
    getUsers: () => clone(data.users),
    getOrders: () => clone(data.orders),
    getOrder: (id) => {
      const order = data.orders.find((item) => item.id === id);

      return order ? clone(order) : null;
    },
    createOrder: (order) => {
      data.orders.push(clone(order));
      persist();

      return clone(order);
    },
    updateOrder: (order) => {
      const index = data.orders.findIndex((item) => item.id === order.id);

      if (index === -1) {
        throw new Error(`Cannot update unknown order "${order.id}".`);
      }

      data.orders[index] = clone(order);
      persist();

      return clone(order);
    },
    reset: () => {
      data = buildSeedData();
      persist();
    },
    getFilePath: () => filePath,
  };
}

const globalForStore = globalThis as typeof globalThis & {
  __trustbridgeDemoStore?: DemoStore;
};

export const demoStore: DemoStore =
  globalForStore.__trustbridgeDemoStore ?? createDemoStore();

if (process.env.NODE_ENV !== "production") {
  globalForStore.__trustbridgeDemoStore = demoStore;
}
