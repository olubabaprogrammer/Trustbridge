import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, userId: string) {
  const response = await page.request.post("/api/demo-login", {
    data: { userId },
    headers: { origin: "http://127.0.0.1:3210" },
  });

  expect(response.ok()).toBeTruthy();
}

test("home page hydrates and leaves the checking-session state", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "Protected Payments for Milestone Work",
    }),
  ).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Log in" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Try the demo" })).toBeVisible();
  await expect(page.getByText("Checking session…")).toHaveCount(0);
});

test("/sellers shows three demo sellers while logged out", async ({ page }) => {
  await page.goto("/sellers");

  await expect(
    page.getByRole("heading", { name: "Sellers on TrustBridge" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Demo Sellers" }).click();
  await expect(
    page.getByRole("heading", { name: "Amara Threads" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Tunde Studio" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Ngozi Atelier" }),
  ).toBeVisible();
});

test("a seller profile shows its statistics", async ({ page }) => {
  await page.goto("/sellers/biz_amara");

  await expect(
    page.getByRole("heading", { name: "Amara Threads" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Track record" }),
  ).toBeVisible();
  await expect(
    page.getByText("On-time delivery", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Completed orders", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Member since [A-Z][a-z]+ \d{4}/)).toBeVisible();
  await expect(
    page.getByText("Account age, not a performance measure."),
  ).toBeVisible();
});

test("demo login as a seller reaches the dashboard", async ({ page }) => {
  await page.goto("/demo-login");
  await page
    .getByRole("button", { name: "Use Amara Okafor demo account" })
    .click();

  await page.waitForURL("**/dashboard");
  await expect(
    page.getByRole("heading", { name: "Welcome, Amara Okafor" }),
  ).toBeVisible();
});

test("an order detail page opens", async ({ page }) => {
  await signIn(page, "usr_seller_amara");
  await page.goto("/orders/ord_1003");

  await expect(
    page.getByRole("heading", { name: "Ankara Two-Piece" }),
  ).toBeVisible();
  await expect(page.getByText("Order not found")).toHaveCount(0);
});

test("the create-order form rejects a past deadline with a clear message", async ({
  page,
}) => {
  await signIn(page, "usr_seller_amara");
  await page.goto("/orders/new");

  await expect(
    page.getByRole("combobox", { name: /^Buyer/ }),
  ).toBeEnabled();
  await page
    .getByRole("combobox", { name: /^Buyer/ })
    .selectOption("usr_buyer_chiamaka");
  await page
    .getByRole("textbox", { name: /^Title/ })
    .fill("E2E past deadline");
  await page
    .getByRole("textbox", { name: /^Item description/ })
    .fill("A smoke-test order.");
  await page.getByRole("spinbutton", { name: /^Quantity/ }).fill("1");
  await page
    .getByRole("textbox", { name: /^Total price/ })
    .fill("100000");
  await page
    .getByRole("textbox", { name: /^Delivery deadline/ })
    .fill("2020-01-01");
  await page
    .getByRole("textbox", { name: /^Acceptance criteria/ })
    .fill("The work is complete.");
  await page
    .getByRole("textbox", { name: /^Cancellation terms/ })
    .fill("As agreed.");
  await page
    .getByRole("textbox", { name: /^Refund terms/ })
    .fill("Simulated refund rules.");
  await page
    .getByRole("textbox", { name: /^Name/ })
    .fill("Milestone one");
  await page
    .getByRole("textbox", { name: /^Amount/ })
    .fill("100000");
  await page
    .getByRole("textbox", { name: /^Due date/ })
    .fill("2020-01-01");

  await page.getByRole("button", { name: "Create draft" }).click();

  await expect(
    page
      .getByText(/Delivery deadline must be today or later/)
      .first(),
  ).toBeVisible();
});

test("the funding checkout moves the order to in progress", async ({
  page,
}) => {
  await signIn(page, "usr_buyer_david");
  await page.goto("/orders/ord_1002");

  await page
    .getByRole("button", { name: "Fund order", exact: true })
    .click();
  await page.waitForURL("**/checkout/**");
  await page
    .getByRole("button", { name: "Simulate successful payment" })
    .click();
  await page.waitForURL("**/orders/ord_1002");

  await expect(
    page.getByRole("heading", { name: "Bridal Party Robe Set" }),
  ).toBeVisible();
  await expect(page.getByText("In progress").first()).toBeVisible();
});

test("sets and sends the session cookie over http", async ({ page }) => {
  const response = await page.request.post("/api/demo-login", {
    data: { userId: "usr_seller_amara" },
    headers: { origin: "http://127.0.0.1:3210" },
  });

  expect(response.ok()).toBeTruthy();

  const cookies = await page.context().cookies();
  const sessionCookie = cookies.find((cookie) => cookie.name === "tb_session");

  expect(sessionCookie?.value).toBeTruthy();
  expect(sessionCookie?.httpOnly).toBe(true);
  expect(sessionCookie?.sameSite).toBe("Lax");

  const session = await page.request.get("/api/session");
  const body = (await session.json()) as { user: { id: string } | null };

  expect(body.user?.id).toBe("usr_seller_amara");
});

test("a real seller can sign up, log out, log in and cannot open a demo order", async ({
  page,
}) => {
  const email = `real-seller-${Date.now()}@example.test`;
  const password = "portfolio password one";

  await page.goto("/signup");
  await page.getByLabel("Your name").fill("Real Seller");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByLabel("Role").selectOption("seller");
  await page.getByLabel("Business name").fill("Real E2E Studio");
  await page.getByLabel("Category").selectOption("fashion");
  await page.getByLabel("Location").fill("Lagos, Nigeria");
  await page
    .getByLabel("Business description")
    .fill("A real seller created by the production-mode browser test.");
  await page.getByRole("button", { name: "Create account" }).click();

  await page.waitForURL("**/dashboard");
  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForURL("**/login");

  await page.locator('input[name="email"]:visible').fill(email);
  await page.locator('input[name="password"]:visible').fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/dashboard");

  await page.goto("/orders/ord_1003");
  await expect(page.getByText("Order not found")).toBeVisible();
});

test("phone-width pages do not scroll horizontally at 375px", async ({
  page,
}) => {
  await signIn(page, "usr_seller_amara");
  await page.setViewportSize({ width: 375, height: 812 });

  const routes = ["/", "/sellers", "/orders/ord_1003"];

  for (const route of routes) {
    await page.goto(route);
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(250);

    if (route === "/orders/ord_1003") {
      await expect(
        page.getByRole("heading", { name: "Payment ledger" }),
      ).toBeVisible();
      await expect(page.getByRole("table")).toBeVisible();
    }

    const widths = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      viewport: window.innerWidth,
    }));

    expect(widths.document, `${route} document width`).toBeLessThanOrEqual(
      widths.viewport + 1,
    );
    expect(widths.body, `${route} body width`).toBeLessThanOrEqual(
      widths.viewport + 1,
    );
  }
});
