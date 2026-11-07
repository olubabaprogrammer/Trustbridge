import { demoStore } from "@/server/store";

export async function GET() {
  return Response.json(demoStore.getUsers());
}
