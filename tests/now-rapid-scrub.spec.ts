import { test, expect } from "@playwright/test";
import { loginWithSeed } from "./e2e-auth";

// ROADMAP §3 success criterion (rapid scrub abort race) — canonical E2E.
//
// "rapidly changing cursor position 5+ times in rapid succession results in
//  final card state reflecting only the last cursor position (AbortController
//  cancels in-flight fetches)"
//
// This spec MUST stay red until plans 11-08 (CursorContext) and 11-11..14
// (cards with the AbortController template from RESEARCH §Pattern 5) land.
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

test.describe("/now — rapid-scrub abort race (ROADMAP §3)", () => {
  test("5 rapid ArrowLeft presses leave only the FINAL cursor's data", async ({
    page,
  }) => {
    const loggedIn = await loginIfPossible(page);
    if (!loggedIn) {
      test.skip(true, "Requires SEED_EMAIL and SEED_PASSWORD env vars");
      return;
    }

    // Bookkeeping for the abort race. Each request to /api/now/** is
    // deliberately delayed proportional to its arrival index, so older
    // (smaller-index) requests resolve LATER than newer ones — that is the
    // exact race that AbortController must cancel.
    const seenMoments: string[] = [];
    let requestIndex = 0;

    await page.route("/api/now/**", async (route) => {
      const myIndex = requestIndex++;
      const url = route.request().url();
      const momentUTC = new URL(url).searchParams.get("cursor") ?? "";
      seenMoments.push(momentUTC);

      // Older requests pay a longer artificial latency than newer ones,
      // forcing late-arriving stale data UNLESS the client aborts.
      const delayMs = (10 - myIndex) * 80;
      await new Promise((r) => setTimeout(r, Math.max(delayMs, 0)));

      if (url.includes("chart-svg")) {
        await route.fulfill({
          status: 200,
          contentType: "image/svg+xml",
          body: '<svg viewBox="0 0 100 100" role="img" aria-label="Transit chart"><circle cx="50" cy="50" r="40" /></svg>',
        });
        return;
      }

      let body: unknown = { _momentUTC: momentUTC, ok: true };
      if (url.includes("moment-chart")) {
        body = {
          _momentUTC: momentUTC,
          sun: { sign: "Taurus", degree: 7, minutes: 12 },
          moon: { sign: "Leo", degree: 22, minutes: 45, phaseGlyph: "🌔", phaseName: "Waxing Gibbous" },
          retrogrades: ["Mercury"],
          voc: null,
          positions: [{ planet: "Mercury", sign: "Aries", degree: 28 }],
        };
      } else if (url.includes("lunation")) {
        body = {
          _momentUTC: momentUTC,
          lastNew: { utc: "2026-04-17T19:24:00Z", sign: "Aries", degree: 27 },
          nextFull: { utc: "2026-05-01T17:09:00Z", sign: "Scorpio", degree: 11 },
          nextNew: { utc: "2026-05-16T20:01:00Z", sign: "Taurus", degree: 25 },
          cyclePercent: 42,
        };
      } else if (url.includes("aspects-at-moment")) {
        body = {
          _momentUTC: momentUTC,
          aspects: [{ planetA: "Sun", planetB: "Moon", aspect: "trine", orb: 0.78, direction: "applying" }],
        };
      } else if (url.includes("upcoming-markers")) {
        body = {
          _momentUTC: momentUTC,
          markers: [{ utc: "2026-04-29T12:00:00Z", type: "ingress", label: "Mercury enters Taurus" }],
        };
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    });

    await page.goto("/now");

    // Wait for cards to settle on initial cursor.
    await expect(page.getByTestId("card-sky-now")).toBeVisible();
    await expect(page.getByTestId("card-lunation")).toBeVisible();
    await expect(page.getByTestId("card-active-aspects")).toBeVisible();
    await expect(page.getByTestId("card-upcoming-markers")).toBeVisible();
    await page.waitForLoadState("networkidle");

    // Capture the cursor BEFORE rapid-scrub.
    const initialCursor = await page
      .getByTestId("cursor-display")
      .getAttribute("data-cursor-utc");

    // Press ArrowLeft 5 times in rapid sequence — NO awaits between presses.
    // Playwright's `page.keyboard.press` queues synchronously through the CDP
    // input domain, so this is the closest we can get to truly racing input.
    const presses = Array.from({ length: 5 }).map(() =>
      page.keyboard.press("ArrowLeft")
    );
    await Promise.all(presses);

    // Wait for the dust to settle: all in-flight requests either resolved or aborted.
    await page.waitForLoadState("networkidle");

    // Capture the FINAL cursor.
    const finalCursor = await page
      .getByTestId("cursor-display")
      .getAttribute("data-cursor-utc");

    expect(finalCursor).not.toBeNull();
    expect(finalCursor).not.toEqual(initialCursor);

    // Each card's body must reflect the FINAL cursor — not an intermediate one.
    // Cards expose `data-moment-utc` on their root mirroring the response that
    // populated their state. If any card holds a stale cursor, the abort logic
    // is broken (this is the failure mode the test is designed to catch).
    for (const id of [
      "card-sky-now",
      "card-lunation",
      "card-active-aspects",
      "card-upcoming-markers",
    ]) {
      const cardMoment = await page
        .getByTestId(id)
        .getAttribute("data-moment-utc");
      expect(cardMoment, `${id} must reflect final cursor`).toBe(finalCursor);
    }

    // The route handler saw at least 1 request per card per cursor change
    // (initial settle + 5 scrub steps × 4 cards = at minimum the scrub
    // requests). The exact count depends on how many initial fetches happen,
    // but the upper bound on observed moments is sane (no infinite loops).
    expect(seenMoments.length).toBeGreaterThan(0);
    expect(seenMoments.length).toBeLessThan(200);
  });
});
