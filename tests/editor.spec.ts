import { test, expect } from "@playwright/test";
import {
  cleanupE2EPerson,
  createE2EPersonWithReport,
  requireSeedLogin,
  setReportContent,
} from "./e2e-fixtures";

test.describe("Editor — EDIT-01 through EDIT-09", () => {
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

  test("EDIT-01: Editor loads report contentJson and renders it in the writing canvas", async ({ page }) => {
    const { person, report } = await createE2EPersonWithReport(page);
    personId = person.id;
    const bodyText = `Seeded editor paragraph ${Date.now()}`;
    await setReportContent(page, report.id, bodyText);

    await page.goto(`/admin/reports/${report.id}`);

    await expect(page.getByTestId("editor-content")).toBeVisible();
    await expect(page.getByTestId("editor-content").getByText(bodyText)).toBeVisible();
    await expect(page.getByText("Saved")).toBeVisible();
  });

  test("EDIT-06: After typing in the editor, a PATCH request fires to /api/reports/[id] within autosave debounce", async ({ page }) => {
    const { person, report } = await createE2EPersonWithReport(page);
    personId = person.id;

    await page.goto(`/admin/reports/${report.id}`);
    const editor = page.locator('[data-testid="editor-content"] .ProseMirror');
    await expect(editor).toBeVisible();
    await editor.click();

    const saveResponse = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/reports/${report.id}`) &&
        response.request().method() === "PATCH" &&
        response.ok(),
      { timeout: 7000 }
    );
    await page.keyboard.type(`Autosave E2E ${Date.now()}`);
    await saveResponse;

    await expect(page.getByText("Saved")).toBeVisible({ timeout: 5000 });
  });

  test("REPO-03: Report title is editable inline — click → type → blur saves via PATCH", async ({ page }) => {
    const { person, report } = await createE2EPersonWithReport(page);
    personId = person.id;
    const newTitle = `E2E Renamed Report ${Date.now()}`;

    await page.goto(`/admin/reports/${report.id}`);
    const title = page.locator('h1[contenteditable="true"]');
    await title.click();
    await page.keyboard.type(newTitle);

    const titleSave = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/reports/${report.id}`) &&
        response.request().method() === "PATCH" &&
        response.ok(),
      { timeout: 5000 }
    );
    await page.getByTestId("editor-content").click();
    await titleSave;

    const res = await page.request.get(`/api/reports/${report.id}`);
    expect(res.ok()).toBeTruthy();
    const updated = await res.json();
    expect(updated.title).toBe(newTitle);
  });

  test("EDIT-02 through EDIT-05 and EDIT-07 through EDIT-09 remain skipped", async () => {
    test.skip(true, "Formatting, bubble-menu, slash-palette, conflict, and beforeunload specs need dedicated editor selectors/stubs before becoming stable launch gates");
  });
});
