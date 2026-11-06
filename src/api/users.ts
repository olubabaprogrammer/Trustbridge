import { fetchJson } from "@/api/client";
import type { User } from "@/types";

export async function getUsers(): Promise<User[]> {
  return fetchJson<User[]>("/api/users");
}
