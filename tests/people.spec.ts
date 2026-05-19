import { test, expect } from "@playwright/test";
import {
  cleanupE2EPerson,
  createE2EPerson,
  createE2EPersonWithReport,
  requireSeedLogin,
} from "./e2e-fixtures";

test.describe("People management (PEOP-01 through PEOP-06)", () => {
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

  test("PEOP-04: Person detail page shows all reports for that person in reports table", async ({ page }) => {
    const { person, report } = await createE2EPersonWithReport(page);
    personId = person.id;

    await page.goto(`/admin/people/${person.id}`);

    await expect(page.getByRole("heading", { name: person.name })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
    await expect(page.getByRole("link", { name: report.title })).toBeVisible();
  });

  test("PEOP-05: People list search filters by name with debounce", async ({ page }) => {
    const person = await createE2EPerson(page, "E2E Search Target");
    personId = person.id;

    await page.goto("/admin/people");
    await page.getByPlaceholder("Search by name or location...").fill(person.name);

    await expect(page.getByRole("link", { name: person.name })).toBeVisible();
    await expect(page.getByText("No people found")).toBeHidden();
  });

  test("PEOP-06: Person detail shows chart data stub and calculate action", async ({ page }) => {
    const person = await createE2EPerson(page, "E2E Chart Stub");
    personId = person.id;

    await page.goto(`/admin/people/${person.id}`);

    await expect(page.getByText("Not yet calculated")).toBeVisible();
    await expect(page.getByRole("button", { name: "Calculate Chart" })).toBeEnabled();
  });

  test("PEOP-01/02/03 remain skipped", async () => {
    test.skip(true, "Creation/edit/geocode flows need stable form-level selectors and geocode stubbing before they are launch gates");
  });
});
