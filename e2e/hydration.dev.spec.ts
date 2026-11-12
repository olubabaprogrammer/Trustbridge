import { expect, test } from "@playwright/test";

test("dev server hydrates the header on 127.0.0.1 and leaves Checking session…", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "Verified commerce for small fashion businesses",
    }),
  ).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Try the demo" })).toBeVisible();
  await expect(page.getByText("Checking session…")).toHaveCount(0);
});
