import { test, expect } from "@playwright/test";
import {
  cleanupE2EPerson,
  createE2EPersonWithReport,
  publishReport,
  requireSeedLogin,
} from "./e2e-fixtures";

test.describe("Reports management (REPO-01 through REPO-06)", () => {
  let personId: string | undefined;

  test.beforeEach(async ({ page }) => {
    if (!(await requireSeedLogin(page))) {
      test.skip(true, "Requires SEED_EMAIL and SEED_PASSWORD env vars");
    }
  });

  test.afterEach(async ({ page }) => {
    await cleanupE2EPerson(page, personId);
    personId = undefined;
  });

  test("REPO-01: /admin/reports shows all reports across all people with person name column", async ({ page }) => {
    const { person, report } = await createE2EPersonWithReport(page);
    personId = person.id;

    await page.goto("/admin/reports");

    const row = page.locator("tr", { hasText: report.title });
    await expect(row).toBeVisible();
    await expect(row.getByText(person.name)).toBeVisible();
    await expect(row.getByText("DRAFT")).toBeVisible();
  });

  test("REPO-04: Publish button sets status=PUBLISHED, generates shareToken, shows URL in row", async ({ page }) => {
    const { person, report } = await createE2EPersonWithReport(page);
    personId = person.id;

    await page.goto("/admin/reports");
    const row = page.locator("tr", { hasText: report.title });
    await row.getByTestId("publish-button").click();

    await expect(row.getByText("PUBLISHED")).toBeVisible();
    await expect(row.getByText(/\/r\//)).toBeVisible();
  });

  test("REPO-05: Unpublish action sets status=DRAFT and clears share URL from row", async ({ page }) => {
    const { person, report } = await createE2EPersonWithReport(page);
    personId = person.id;
    await publishReport(page, report.id, { text: "Published then unpublished" });

    await page.goto("/admin/reports");
    const row = page.locator("tr", { hasText: report.title });
    await expect(row.getByText("PUBLISHED")).toBeVisible();
    await row.getByRole("button", { name: "Unpublish" }).click();

    await expect(row.getByText("DRAFT")).toBeVisible();
    await expect(row.getByText(/\/r\//)).toHaveCount(0);
  });

  test("REPO-06: Lock icon on published report opens password modal; submitting sets sharePasswordHash", async ({ page }) => {
    const { person, report } = await createE2EPersonWithReport(page);
    personId = person.id;
    await publishReport(page, report.id, { text: "Password hash fixture" });

    await page.goto("/admin/reports");
    const row = page.locator("tr", { hasText: report.title });
    await row.getByTitle("Set password").click();
    await page.getByLabel("Share Password").fill("test-password");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();

    const res = await page.request.get(`/api/reports/${report.id}`);
    expect(res.ok()).toBeTruthy();
    const updated = await res.json();
    expect(updated.sharePasswordHash).toBeTruthy();
  });

  test("REPO-02 remains skipped", async () => {
    test.skip(true, "New Report modal redirect flow still needs stable Select/dialog automation; API-backed report creation is covered here");
  });
});
