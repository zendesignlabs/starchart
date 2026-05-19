import { test, expect } from "@playwright/test";

// AUTH-03: Unauthenticated /admin redirects to /login
test("unauthenticated /admin redirects to /login", async ({ page }) => {
  await page.goto("/admin/people");
  await expect(page).toHaveURL(/\/login/);
});

// AUTH-04: /r/[shareToken] is public (no redirect to /login)
test("/r/[shareToken] is public", async ({ page }) => {
  await page.goto("/r/test-token");
  await expect(page).not.toHaveURL(/\/login/);
});

// AUTH-01/02: Sign in and stay signed in
// Requires SEED_EMAIL and SEED_PASSWORD env vars; skipped if absent
const seedEmail = process.env.SEED_EMAIL;
const seedPassword = process.env.SEED_PASSWORD;

test(
  "can sign in and stay signed in",
  {
    annotation: {
      type: "skip-condition",
      description: "Requires SEED_EMAIL and SEED_PASSWORD env vars",
    },
  },
  async ({ page }) => {
    if (!seedEmail || !seedPassword) {
      test.skip();
      return;
    }

    await page.goto("/login");
    await page.getByLabel(/email/i).fill(seedEmail);
    await page.getByLabel(/password/i).fill(seedPassword);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/now/);
    await expect(page.getByRole("heading", { name: /now dashboard/i })).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/now/);
    await expect(page.getByRole("link", { name: /people/i })).toBeVisible();
  }
);
