import { expect, type Page } from "@playwright/test";

let cachedCookies: Parameters<ReturnType<Page["context"]>["addCookies"]>[0] | null = null;

export async function loginWithSeed(page: Page): Promise<boolean> {
  const email = process.env.SEED_EMAIL;
  const password = process.env.SEED_PASSWORD;
  if (!email || !password) return false;

  if (cachedCookies?.length) {
    await page.context().addCookies(cachedCookies);
    return true;
  }

  const login = await page.request.post("/api/auth/sign-in/email", {
    data: { email, password },
  });
  expect(login.ok(), `seed login failed: ${login.status()} ${await login.text()}`).toBeTruthy();

  const state = await page.context().storageState();
  cachedCookies = state.cookies;
  return true;
}
