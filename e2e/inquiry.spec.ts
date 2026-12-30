import { expect, test } from "@playwright/test";

test("an inquiry becomes a linked order", async ({ page, context, baseURL }) => {
  const origin = baseURL ?? "";
  const loginAs = (userId: string) =>
    context.request.post("/api/demo-login", {
      data: { userId },
      headers: { origin },
    });

  await loginAs("usr_buyer_david");
  const created = await context.request.post("/api/inquiries", {
    data: {
      businessId: "biz_amara",
      itemTitle: "Linked agbada",
      description: "Navy, three pieces.",
      targetBudgetKobo: 9_000_000,
    },
    headers: { origin },
  });
  const { inquiry } = (await created.json()) as { inquiry: { id: string } };

  await loginAs("usr_seller_amara");
  await page.goto("/dashboard");
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Inquiries" })
    .click();
  await expect(page.getByRole("heading", { name: "Client inquiries" })).toBeVisible();
  // Next keeps the previous page hidden in the DOM; roles skip hidden links.
  await page.getByRole("link", { name: /^Linked agbada/ }).first().click();
  await page.getByRole("link", { name: "Create order agreement" }).click();

  await expect(page.getByRole("paragraph").filter({ hasText: /^David Adeyemi$/, visible: true })).toBeVisible();
  await expect(page.locator("#title")).toHaveValue(
    "Linked agbada",
  );

  const date = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  await page.locator("#deliveryDeadline").fill(date);
  await page.locator("#acceptanceCriteria").fill("Fits the measurements.");
  await page.locator("#cancellationTerms").fill("Before funding only.");
  await page.locator("#refundTerms").fill("Through a dispute.");
  await page.locator("#milestone-0-dueDate").fill(date);
  await page.locator('form button[type="submit"]:visible').click();
  await expect(page).toHaveURL(/\/orders\/ord_\d+$/);
  const orderPath = new URL(page.url()).pathname;

  await page.goto(`/inquiries/${inquiry.id}`);
  await expect(page.getByText("Order created").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "View order" })).toHaveAttribute(
    "href",
    orderPath,
  );

  await loginAs("usr_reviewer_kemi");
  await page.goto(`/inquiries/${inquiry.id}`);
  await expect(
    page.getByText("Only the buyer and seller can write here."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Send" })).toHaveCount(0);
});
