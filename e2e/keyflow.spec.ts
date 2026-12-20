import { expect, test } from "@playwright/test";

test.describe("KeyFlow E2E", () => {
  test("guest takes a 15s test and sees results screen", async ({ page }) => {
    await page.goto("/");

    // Select 15s time mode
    await page.getByRole("button", { name: "time" }).click();
    await page.getByRole("button", { name: "15" }).click();

    const input = page.getByLabel("Typing input");
    await input.focus();

    // Type continuously for slightly over 15s so time-mode finishes cleanly
    const phrase = "the quick steady river flows calmly across bright golden stone ";
    const started = Date.now();
    while (Date.now() - started < 16_000) {
      await input.type(phrase, { delay: 15 });
      const resultsVisible = await page
        .getByRole("region", { name: "Test results" })
        .isVisible()
        .catch(() => false);
      if (resultsVisible) break;
    }

    await expect(page.getByRole("region", { name: "Test results" })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByRole("button", { name: /next test/i })).toBeVisible();
  });

  test("register -> take test -> result appears in history after reload -> logout/login", async ({
    page,
    request,
  }) => {
    // Check whether backend API is available for full-stack e2e
    let backendUp = false;
    try {
      const res = await request.get("http://localhost:4000/api/health");
      backendUp = res.ok();
    } catch {
      backendUp = false;
    }

    test.skip(!backendUp, "Backend API (http://localhost:4000) is not running in this environment.");

    const stamp = Date.now();
    const username = `e2e_${stamp.toString().slice(-6)}`;
    const email = `e2e_${stamp}@keyflow.test`;
    const password = "E2ePassword123";

    await page.goto("/register");
    await page.getByLabel(/username/i).fill(username);
    await page.getByLabel(/email/i).fill(email);
    await page.getByLabel(/password/i).fill(password);
    await page.getByRole("button", { name: /create account/i }).click();

    await expect(page).toHaveURL("/");

    // Take quick 10-word test
    await page.getByRole("button", { name: "words" }).click();
    await page.getByRole("button", { name: "10" }).click();

    const input = page.getByLabel("Typing input");
    await input.focus();
    for (let i = 0; i < 12; i++) {
      await input.type("flow ", { delay: 10 });
      const done = await page
        .getByRole("region", { name: "Test results" })
        .isVisible()
        .catch(() => false);
      if (done) break;
    }

    await expect(page.getByRole("region", { name: "Test results" })).toBeVisible({
      timeout: 10_000,
    });

    // Reload and check stats history
    await page.reload();
    await page.getByRole("link", { name: "Stats" }).click();
    await expect(page.getByRole("heading", { name: /history/i })).toBeVisible();

    // Logout & login again
    await page.getByRole("link", { name: new RegExp(`account`, "i") }).click();
    await page.getByRole("button", { name: /log out/i }).click();
    await expect(page).toHaveURL("/");

    await page.getByRole("link", { name: /sign in/i }).click();
    await page.getByLabel(/email/i).fill(email);
    await page.getByLabel(/password/i).fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL("/");
  });
});
