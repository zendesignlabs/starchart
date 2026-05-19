import { test, expect } from "@playwright/test";
import { loginWithSeed } from "./e2e-auth";

// SET-04 — RED E2E contract for Settings dashboard defaults save+reload.
//
// Skipped without SEED_EMAIL + SEED_PASSWORD env vars (mirrors
// tests/auth.spec.ts pattern). The test logs in via the seeded practitioner,
// navigates to /admin/settings, opens the "Defaults" tab, fills the 3 new
// dashboard defaults + clicks Save, then reloads and asserts values persist.
//
// Until plan 09-10 (DefaultsForm UI extension) and plan 09-03 (PATCH zod
// extension) ship, these tests are RED on the controls (label / radio /
// checkbox queries) — the locked acceptance gate for SET-04.

test.describe("Settings — Dashboard defaults (SET-04)", () => {
  test.beforeEach(async ({ page }) => {
    const loggedIn = await loginWithSeed(page);
    if (!loggedIn) {
      test.skip();
      return;
    }

    // Navigate to settings then click the Defaults tab.
    await page.goto("/admin/settings");
    await expect(page).toHaveURL(/\/admin\/settings/);
    await expect(page.getByRole("heading", { name: /settings/i })).toBeVisible();
    await page.getByRole("tab", { name: /defaults/i }).click();
  });

  test("save and reload preserves all 3 dashboard defaults", async ({ page }) => {
    await page.getByLabel(/default orb/i).fill("2.5");
    await page.getByRole("radio", { name: /hour|step by hour/i }).click();
    await page.getByLabel(/show minor aspects/i).check();
    await page.getByRole("button", { name: /save/i }).click();
    await expect(page.getByText(/defaults saved/i)).toBeVisible();
    await page.reload();
    await page.getByRole("tab", { name: /defaults/i }).click();
    await expect(page.getByLabel(/default orb/i)).toHaveValue("2.5");
    await expect(
      page.getByRole("radio", { name: /hour|step by hour/i }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(page.getByLabel(/show minor aspects/i)).toBeChecked();
  });

  test("practice location label is shown (renamed from default transit location)", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /practice location/i }),
    ).toBeVisible();
  });
});
