import { demoStore } from "@/server/store";

// MOVE TO BACKEND (replaced by the database in Block 9): demo data reset is a
// development-only convenience. It must not exist in production.
export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return Response.json({ error: "Not found." }, { status: 404 });
  }

  await demoStore.reset(new Date().toISOString());

  return Response.json({ ok: true });
}
