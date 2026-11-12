import { demoStore } from "@/server/store";

export async function GET() {
  return Response.json(await demoStore.getUsers());
}
