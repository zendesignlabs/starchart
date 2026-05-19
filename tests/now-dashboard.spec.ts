import { test, expect } from "@playwright/test";
import { loginWithSeed } from "./e2e-auth";

// /now happy-path E2E (DASH-01, DASH-02, DASH-03, DASH-04, DASH-05, DASH-06, DASH-08).
//
// These specs MUST fail until the full /now stack lands across plans
// 11-04..14 (CursorContext, page chassis, ScrubberHeader, four cards, popovers).
//
// Login: reuses the same SEED_EMAIL / SEED_PASSWORD pattern as tests/auth.spec.ts.
// If the seed env vars are absent, the login-dependent tests skip — matching the
// existing convention so CI without seed credentials is not red.
//
// TODO Phase 9: remove this route stub once proxy routes return real data.
// Until plan 11-04..14 wire up real `/api/now/*` proxy routes, the cards' fetches
// will 404. The route stub below feeds deterministic fixture JSON so the visual
// contract assertions can run against a stable card body.
//
// Card contract (must be honored by plans 11-11..14 — see now-rapid-scrub.spec.ts):
//   SkyNowCard root         data-testid="card-sky-now"
//   LunationCycleCard root  data-testid="card-lunation"
//   ActiveAspectsCard root  data-testid="card-active-aspects"
//   UpcomingMarkersCard     data-testid="card-upcoming-markers"
//   CursorDisplay           data-testid="cursor-display"

const loginIfPossible = loginWithSeed;

async function stubNowApi(page: import("@playwright/test").Page) {
  // TODO Phase 9: remove this route stub once proxy routes return real data.
  await page.route("/api/now/**", async (route) => {
    const url = route.request().url();
    if (url.includes("chart-svg")) {
      await route.fulfill({
        status: 200,
        contentType: "image/svg+xml",
        body: '<svg viewBox="0 0 100 100" role="img" aria-label="Transit chart"><circle cx="50" cy="50" r="40" /></svg>',
      });
      return;
    }

    let body: unknown = {};
    if (url.includes("moment-chart")) {
      body = {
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
        positions: [
          { planet: "Mercury", sign: "Aries", degree: 28 },
          { planet: "Venus", sign: "Aries", degree: 15 },
        ],
      };
    } else if (url.includes("lunation")) {
      body = {
        lastNew: { utc: "2026-04-17T19:24:00Z", sign: "Aries", degree: 27 },
        nextFull: { utc: "2026-05-01T17:09:00Z", sign: "Scorpio", degree: 11 },
        nextNew: { utc: "2026-05-16T20:01:00Z", sign: "Taurus", degree: 25 },
        cyclePercent: 42,
      };
    } else if (url.includes("aspects-at-moment")) {
      body = {
        aspects: [
          {
            planetA: "Sun",
            planetB: "Moon",
            aspect: "trine",
            orb: 0.78,
            direction: "applying",
          },
        ],
      };
    } else if (url.includes("upcoming-markers")) {
      body = {
        markers: [
          {
            utc: "2026-04-29T12:00:00Z",
            type: "ingress",
            label: "Mercury enters Taurus",
          },
        ],
      };
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

test.describe("/now — happy path (E2E)", () => {
  test("authenticated visitor sees all 4 card titles", async ({ page }) => {
    const loggedIn = await loginIfPossible(page);
    if (!loggedIn) {
      test.skip(true, "Requires SEED_EMAIL and SEED_PASSWORD env vars");
      return;
    }
    await stubNowApi(page);
    await page.goto("/now");

    await expect(page.getByText("SKY NOW", { exact: true })).toBeVisible();
    await expect(
      page.getByText("LUNATION CYCLE", { exact: true })
    ).toBeVisible();
    await expect(
      page.getByText("ACTIVE ASPECTS", { exact: true })
    ).toBeVisible();
    await expect(
      page.getByText("UPCOMING MARKERS", { exact: true })
    ).toBeVisible();
  });

  test("clicking the cursor display opens the datetime picker popover", async ({
    page,
  }) => {
    const loggedIn = await loginIfPossible(page);
    if (!loggedIn) {
      test.skip(true, "Requires SEED_EMAIL and SEED_PASSWORD env vars");
      return;
    }
    await stubNowApi(page);
    await page.goto("/now");

    await page.getByTestId("cursor-display").click();
    await expect(page.getByText("Pick a moment")).toBeVisible();
  });

  test("step-forward arrow triggers stale-fade on at least one card", async ({
    page,
  }) => {
    const loggedIn = await loginIfPossible(page);
    if (!loggedIn) {
      test.skip(true, "Requires SEED_EMAIL and SEED_PASSWORD env vars");
      return;
    }

    // Inject a small delay on the API stub so the in-flight stale-fade window is
    // observable. Without this, the assertion would race the network reply.
    await page.route("/api/now/**", async (route) => {
      await new Promise((r) => setTimeout(r, 250));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({}),
      });
    });

    await page.goto("/now");

    await page
      .getByRole("button", { name: /step forward one/i })
      .click();

    // At least one card body should report `aria-busy="true"` while the new
    // request is in flight. We poll briefly because the busy attribute is
    // toggled synchronously inside the effect.
    await expect(page.locator('[aria-busy="true"]').first()).toBeVisible({
      timeout: 1000,
    });
  });
});
