import { connection } from "next/server";
import { getSessionUser } from "@/lib/session";
import { demoStore } from "@/server/store";

export async function GET() {
  await connection();
  const sessionUser = await getSessionUser();
  const users = await demoStore.getUsers();

  const realm = sessionUser?.realm ?? "demo";
  return Response.json(users.filter((user) => user.realm === realm));
}
