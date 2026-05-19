import { test, expect } from "@playwright/test";
import {
  cleanupE2EPerson,
  createE2EPersonWithReport,
  publishReport,
  requireSeedLogin,
} from "./e2e-fixtures";

test.describe("Public report access", () => {
  let personId: string | undefined;

  test.afterEach(async ({ page }) => {
    await cleanupE2EPerson(page, personId);
    personId = undefined;
  });

  test("AUTH-04: /r/[token] navigates without redirecting to /login", async ({ page }) => {
    await page.goto("/r/test-token-no-auth");

    expect(page.url()).not.toContain("/login");
  });

  test("REPO-06: /r/[shareToken] for password-protected report shows password prompt before content", async ({ page }) => {
    if (!(await requireSeedLogin(page))) {
      test.skip(true, "Requires SEED_EMAIL and SEED_PASSWORD env vars");
    }

    const { person, report } = await createE2EPersonWithReport(page);
    personId = person.id;
    const secretContent = `Protected E2E content ${Date.now()}`;
    const { shareToken } = await publishReport(page, report.id, {
      password: "client-password",
      text: secretContent,
    });

    await page.context().clearCookies();
    await page.goto(`/r/${shareToken}`);

    await expect(page.getByText("This report is password-protected.")).toBeVisible();
    await expect(page.getByPlaceholder("Enter password")).toBeVisible();
    await expect(page.getByText(secretContent)).toHaveCount(0);

    // Restore the seeded session before cleanup; this test intentionally cleared
    // cookies to prove the public route does not rely on practitioner auth.
    await requireSeedLogin(page);
    await cleanupE2EPerson(page, personId);
    personId = undefined;
  });
});
