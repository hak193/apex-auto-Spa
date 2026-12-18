import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { day } from "../lib/catalog";
test("mobile request, owner access, updates and customer history", async ({
  page,
  request,
}) => {
  let row: Record<string, unknown> = {};
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://localhost");
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const input = raw ? JSON.parse(raw) : {};
    const reply = (value: unknown, status = 200) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(value));
    };
    const role = input.email === "staff@example.com" ? "staff" : "owner";
    const user = {
      id: crypto.randomUUID(),
      app_metadata: { role },
      email: input.email,
    };
    if (url.pathname === "/auth/v1/token")
      return reply({
        user,
        access_token: role,
        refresh_token: "testing",
        expires_in: 3600,
        token_type: "bearer",
      });
    if (req.method === "POST" && url.pathname === "/rest/v1/bookings") {
      if (row.id) return reply({ code: "23505" }, 409);
      row = { ...input, status: "pending", notes: "", revision: 0 };
      return reply({}, 201);
    }
    if (req.headers.authorization !== "Bearer owner") return reply({}, 403);
    if (url.pathname === "/auth/v1/user") return reply(user);
    if (req.method === "PATCH") {
      Object.assign(row, input);
      return reply(row);
    }
    res.setHeader("content-range", "0-0/1");
    if (url.pathname === "/rest/v1/customers")
      return reply([
        { ...row, full_name: row.customer_name, booking_count: 1 },
      ]);
    return reply([row]);
  });
  await new Promise<void>((resolve) =>
    server.listen(3599, "127.0.0.1", resolve),
  );
  try {
    expect(
      (
        await request.post("/api/bookings", { data: { service: "unknown" } })
      ).status(),
    ).toBe(422);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 950 });
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (process.env.CAPTURE)
        await page.screenshot({ path: "/tmp/site" + width + ".png" });
    }
    await page.getByRole("button", { name: /SUV/ }).click();
    await page.getByRole("button", { name: /^Wash & Seal/ }).click();
    await expect(page.locator(".total")).toContainText("$210");
    for (const [name, value] of Object.entries({
      customer_name: "Demo Customer",
      phone: "6175550100",
      email: "demo@example.com",
      address: "100 Test Street, Boston MA 02111",
      preferred_date: day(2),
    }))
      await page.locator("[name=" + name + "]").fill(value);
    await page.getByRole("button", { name: /Request booking/ }).click();
    await expect(page.locator("#receipt")).toContainText("$210");
    expect(row.estimated_price).toBe(210);
    expect((await request.post("/api/bookings", { data: row })).status()).toBe(
      409,
    );
    await page.goto("/owner");
    const login = async (email: string) => {
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill("fixture");
      await page.getByRole("button", { name: "Sign in" }).click();
    };
    await login("staff@example.com");
    await expect(page.getByText(/Owner sign-in required/)).toBeVisible();
    await login("owner@example.com");
    await expect(page.locator(".record")).toContainText("Demo Customer");
    await page.getByText(/Manage booking/).click();
    await page.locator(".record select[name=status]").selectOption("confirmed");
    await page.locator("[name=start_time]").fill("10:00");
    await page.getByText("Save changes").click();
    await expect(page.getByText("Booking updated.")).toBeVisible();
    expect(row.status).toBe("confirmed");
    await page.getByText("Customers", { exact: true }).click();
    await expect(page.getByText("View history →")).toBeVisible();
    await page.getByText("Sign out").click();
    await expect(page.getByText("Owner sign in")).toBeVisible();
  } finally {
    server.close();
  }
});
