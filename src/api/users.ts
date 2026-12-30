import { fetchJson } from "@/api/client";
import type { PublicUser, User } from "@/types";

/** Names of the people involved in your orders. */
export async function getUsers(): Promise<PublicUser[]> {
  return fetchJson<PublicUser[]>("/api/users");
}

/** The made-up accounts anyone can use on the demo login page. */
export async function getDemoUsers(): Promise<User[]> {
  return fetchJson<User[]>("/api/users/demo");
}
