import { expect, type Page } from "@playwright/test";
import { loginWithSeed } from "./e2e-auth";

export const tiptapDoc = (text: string) => ({
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text }],
    },
  ],
});

export async function requireSeedLogin(page: Page) {
  if (!(await loginWithSeed(page))) {
    return false;
  }
  return true;
}

export async function createE2EPerson(page: Page, namePrefix = "E2E Person") {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const res = await page.request.post("/api/people", {
    data: {
      name: `${namePrefix} ${suffix}`,
      birthDatetime: "1990-01-02T12:34:00.000Z",
      birthTimezone: "America/New_York",
      birthLat: 40.7128,
      birthLng: -74.006,
      birthPlace: "New York, NY, USA",
      notes: "Created by Playwright E2E fixture",
    },
  });
  expect(res.ok(), `create person failed: ${res.status()} ${await res.text()}`).toBeTruthy();
  return (await res.json()) as { id: string; name: string };
}

export async function createE2EReport(
  page: Page,
  personId: string,
  titlePrefix = "E2E Report"
) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const res = await page.request.post("/api/reports", {
    data: {
      personId,
      title: `${titlePrefix} ${suffix}`,
      reportType: "NATAL",
    },
  });
  expect(res.ok(), `create report failed: ${res.status()} ${await res.text()}`).toBeTruthy();
  return (await res.json()) as { id: string; title: string; person?: { id: string; name: string } };
}

export async function createE2EPersonWithReport(page: Page) {
  const person = await createE2EPerson(page);
  const report = await createE2EReport(page, person.id);
  return { person, report };
}

export async function setReportContent(page: Page, reportId: string, text: string) {
  const res = await page.request.patch(`/api/reports/${reportId}`, {
    data: { contentJson: tiptapDoc(text) },
  });
  expect(res.ok(), `set report content failed: ${res.status()} ${await res.text()}`).toBeTruthy();
}

export async function publishReport(
  page: Page,
  reportId: string,
  options: { password?: string; text?: string } = {}
) {
  const res = await page.request.post(`/api/reports/${reportId}/publish`, {
    data: {
      ...(options.password ? { password: options.password } : {}),
      ...(options.text ? { contentJson: tiptapDoc(options.text) } : {}),
    },
  });
  expect(res.ok(), `publish report failed: ${res.status()} ${await res.text()}`).toBeTruthy();
  return (await res.json()) as { shareToken: string; updatedAt: string };
}

export async function cleanupE2EPerson(page: Page, personId?: string) {
  if (!personId) return;
  await page.request.delete(`/api/people/${personId}`).catch(() => undefined);
}
