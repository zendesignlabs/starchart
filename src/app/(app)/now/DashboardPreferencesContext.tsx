"use client";

/**
 * Shared dashboard prefs state for /now.
 *
 * Wraps the existing useDashboardPreferences hook in a single Provider so all
 * cards read from ONE state instance. Without this, every card had its own
 * useState + fetch, meaning a hide/persist in one card's popover never
 * propagated to its siblings until the next page mount (i.e., a reload).
 *
 * Cards now consume `useDashboardPrefs()` from this context. The underlying
 * hook stays unchanged so its existing tests are untouched.
 */

import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import {
  useDashboardPreferences,
  type DashboardPreferences,
} from "@/hooks/useDashboardPreferences";

type Value = ReturnType<typeof useDashboardPreferences>;

const Ctx = createContext<Value | null>(null);

export function DashboardPreferencesProvider({
  initial,
  children,
}: {
  initial?: DashboardPreferences;
  children: ReactNode;
}) {
  const value = useDashboardPreferences(initial);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Read shared dashboard prefs + persist function.
 *
 * When no provider is mounted (component isolation in tests, storybook-style
 * previews) this falls back to a fresh local hook instance so cards still
 * render. Production always wraps the dashboard in <DashboardPreferencesProvider>,
 * so the fallback is never hit at runtime — cards share one state via the
 * provider. The fallback hook call is unconditional (always invoked) so the
 * Rules of Hooks are satisfied.
 */
export function useDashboardPrefs(): Value {
  const ctx = useContext(Ctx);
  const fallback = useDashboardPreferences();
  return ctx ?? fallback;
}
