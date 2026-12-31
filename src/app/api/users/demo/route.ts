import { connection } from "next/server";

import { demoStore } from "@/server/store";

// Public on purpose: these are the made-up accounts on the demo login page.
export async function GET() {
  await connection();
  const users = await demoStore.getUsers();

  return Response.json(users.filter((user) => user.realm === "demo"));
}
