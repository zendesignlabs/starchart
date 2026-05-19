import { test, expect } from "@playwright/test";

// ROUTE-02 — Unauthenticated /now must redirect to /login.
//
// These specs MUST fail until plan 11-05 (proxy matcher) and 11-09 (page
// chassis with auth.getSession() guard) land. They will flip green once both
// the proxy matcher includes `/now` / `/now/:path*` and the page-level guard
// is wired.

test.describe("ROUTE-02 — /now auth gate (E2E)", () => {
  // Run with no persisted storage state (incognito-equivalent).
  test.use({ storageState: { cookies: [], origins: [] } });

  test("incognito visit to /now redirects to /login", async ({ page }) => {
    await page.goto("/now");
    await expect(page).toHaveURL(/\/login/);
  });

  test("direct fetch of /now without cookie returns 307 to /login", async ({
    page,
  }) => {
    const response = await page.request.get("/now", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    const location = response.headers()["location"] ?? "";
    expect(location).toMatch(/\/login/);
  });
});
