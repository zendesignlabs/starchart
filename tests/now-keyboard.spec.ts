import { test, expect } from "@playwright/test";
import { loginWithSeed } from "./e2e-auth";

// /now keyboard contract (UI-SPEC §"Keyboard shortcuts").
//
// Active only when /now is focused AND no <input>/<textarea>/[contenteditable]
// has focus. This spec verifies that contract end-to-end.
//
// MUST stay red until plans 11-08 (CursorContext keyboard handlers) and
// 11-09..10 (page chassis + ScrubberHeader) land.
//
// TODO Phase 9 dependency: until /api/now/* proxy routes return real data,
// the route handler in this spec doubles as the data source. Remove the
// fixture body once plan 11-04 lands the proxy routes.
//
// data-testid contract (must be honored by plans 11-09..14):
//   SkyNowCard root          data-testid="card-sky-now"
//   LunationCycleCard root   data-testid="card-lunation"
//   ActiveAspectsCard root   data-testid="card-active-aspects"
//   UpcomingMarkersCard root data-testid="card-upcoming-markers"
//   CursorDisplay            data-testid="cursor-display"

const loginIfPossible = loginWithSeed;

async function stubNowApi(page: import("@playwright/test").Page) {
  await page.route("/api/now/**", async (route) => {
    const url = route.request().url();
    const cursor = new URL(url).searchParams.get("cursor") ?? "";
    if (url.includes("chart-svg")) {
      await route.fulfill({
        status: 200,
        contentType: "image/svg+xml",
        body: '<svg viewBox="0 0 100 100" role="img" aria-label="Transit chart"><circle cx="50" cy="50" r="40" /></svg>',
      });
      return;
    }

    let body: unknown = { _momentUTC: cursor, ok: true };
    if (url.includes("moment-chart")) {
      body = {
        _momentUTC: cursor,
        sun: { sign: "Taurus", degree: 7, minutes: 12 },
        moon: {
          sign: "Leo",
          degree: 22,
          minutes: 45,
          phaseGlyph: "🌔",
          phaseName: "Waxing Gibbous",
        },
        retrogrades: ["Mercury"],
        voc: null,
        positions: [{ planet: "Mercury", sign: "Aries", degree: 28 }],
      };
    } else if (url.includes("lunation")) {
      body = {
        _momentUTC: cursor,
        lastNew: { utc: "2026-04-17T19:24:00Z", sign: "Aries", degree: 27 },
        nextFull: { utc: "2026-05-01T17:09:00Z", sign: "Scorpio", degree: 11 },
        nextNew: { utc: "2026-05-16T20:01:00Z", sign: "Taurus", degree: 25 },
        cyclePercent: 42,
      };
    } else if (url.includes("aspects-at-moment")) {
      body = {
        _momentUTC: cursor,
        aspects: [
          { planetA: "Sun", planetB: "Moon", aspect: "trine", orb: 0.78, direction: "applying" },
        ],
      };
    } else if (url.includes("upcoming-markers")) {
      body = {
        _momentUTC: cursor,
        markers: [{ utc: "2026-04-29T12:00:00Z", type: "ingress", label: "Mercury enters Taurus" }],
      };
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

test.describe("/now — keyboard contract (UI-SPEC)", () => {
  test("Space toggles play/pause (aria-pressed)", async ({ page }) => {
    const loggedIn = await loginIfPossible(page);
    if (!loggedIn) {
      test.skip(true, "Requires SEED_EMAIL and SEED_PASSWORD env vars");
      return;
    }
    await stubNowApi(page);
    await page.goto("/now");

    // Wait for the scrubber to mount.
    const playButton = page.getByRole("button", { name: /^Play\b|^Pause\b/i });
    await expect(playButton).toBeVisible();

    // Initial state: not pressed.
    await expect(playButton).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("Space");
    await expect(playButton).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("Space");
    await expect(playButton).toHaveAttribute("aria-pressed", "false");
  });

  test("N snaps cursor to now; → moves it away and Now button glows", async ({
    page,
  }) => {
    const loggedIn = await loginIfPossible(page);
    if (!loggedIn) {
      test.skip(true, "Requires SEED_EMAIL and SEED_PASSWORD env vars");
      return;
    }
    await stubNowApi(page);
    await page.goto("/now");

    const cursor = page.getByTestId("cursor-display");
    const nowButton = page.getByRole("button", {
      name: /reset cursor to current moment/i,
    });

    // Press N: cursor at-now indicator visible.
    await page.keyboard.press("KeyN");
    await expect(cursor.getByText("· now")).toBeVisible();

    // Press →: cursor moves, "· now" indicator disappears, Now button gains
    // bg-accent-yellow class (away-from-now hot state per UI-SPEC).
    await page.keyboard.press("ArrowRight");
    await expect(cursor.getByText("· now")).toBeHidden();

    const nowButtonClass = await nowButton.evaluate(
      (el) => (el as HTMLElement).className
    );
    expect(nowButtonClass).toContain("bg-accent-yellow");
  });

  test("input focus suppresses arrow shortcuts; blur restores them", async ({
    page,
  }) => {
    const loggedIn = await loginIfPossible(page);
    if (!loggedIn) {
      test.skip(true, "Requires SEED_EMAIL and SEED_PASSWORD env vars");
      return;
    }
    await stubNowApi(page);
    await page.goto("/now");

    const cursor = page.getByTestId("cursor-display");
    await expect(cursor).toBeVisible();

    // Open the datetime picker and focus the date input.
    await cursor.click();
    await expect(page.getByText("Pick a moment")).toBeVisible();
    await page.locator('input[type="date"]').focus();
    await expect(page.locator('input[type="date"]')).toBeFocused();
    const before = await cursor.getAttribute("data-cursor-utc");

    // While focused inside the popover input: ← must NOT change cursor.
    await page.keyboard.press("ArrowLeft");
    const duringFocus = await cursor.getAttribute("data-cursor-utc");
    expect(duringFocus).toBe(before);

    // Close popover (Esc), focus returns to trigger.
    await page.keyboard.press("Escape");
    await expect(page.getByText("Pick a moment")).toHaveCount(0);

    // Now ← must move the cursor.
    await page.keyboard.press("ArrowLeft");
    const after = await cursor.getAttribute("data-cursor-utc");
    expect(after).not.toBe(before);
  });

  test("Week unit + → advances cursor by exactly 7 days", async ({ page }) => {
    const loggedIn = await loginIfPossible(page);
    if (!loggedIn) {
      test.skip(true, "Requires SEED_EMAIL and SEED_PASSWORD env vars");
      return;
    }
    await stubNowApi(page);
    await page.goto("/now");

    // Click the Week segmented-control option (radio role per UI-SPEC).
    await page.getByRole("radio", { name: /step by week/i }).click();

    const cursor = page.getByTestId("cursor-display");
    const beforeIso = await cursor.getAttribute("data-cursor-utc");
    expect(beforeIso).toBeTruthy();

    await page.keyboard.press("ArrowRight");

    const afterIso = await cursor.getAttribute("data-cursor-utc");
    expect(afterIso).toBeTruthy();

    const beforeMs = Date.parse(beforeIso!);
    const afterMs = Date.parse(afterIso!);
    const deltaDays = (afterMs - beforeMs) / (1000 * 60 * 60 * 24);

    // 7 days exact, allowing for DST-jitter tolerance of ±1 hour.
    expect(deltaDays).toBeGreaterThan(6.95);
    expect(deltaDays).toBeLessThan(7.05);
  });
});
