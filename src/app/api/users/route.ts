import { connection } from "next/server";

import { demoStore } from "@/server/store";

export async function GET() {
  await connection();
  const users = await demoStore.getUsers();

  return Response.json(users.filter((user) => user.realm === "demo"));
}
