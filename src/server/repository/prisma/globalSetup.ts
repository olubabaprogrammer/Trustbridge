import { buildPrismaTestTemplate, resetPrismaTestTemplates } from "./templates";

export default async function globalSetup(): Promise<void> {
  resetPrismaTestTemplates();
  await buildPrismaTestTemplate("2026-11-01T00:00:00.000Z");
  await buildPrismaTestTemplate("2026-11-06T12:00:00.000Z");
  await buildPrismaTestTemplate("2027-01-06T12:00:00.000Z");
}
