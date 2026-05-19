import { describe, it, expect } from 'vitest';
import * as swe from 'sweph';
import { scanUpcomingMarkers } from '../../lib/markers.js';
// RED until plan 08-03 ships findEclipses replacing STUB_eclipses_REMOVE_IN_PHASE_8
import { findEclipses } from '../../lib/markers.js';
// Used by the absence assertion (Test 3) — module-level introspection
import * as markersModule from '../../lib/markers.js';

const { SE_GREG_CAL } = swe.constants;

describe('scanUpcomingMarkers', () => {
  it('returns array of markers with {type, momentUTC, body}', () => {
    // 2026-04-27T18:00 UTC -> JD
    const jd = swe.julday(2026, 4, 27, 18, SE_GREG_CAL);
    const markers = scanUpcomingMarkers(jd, 30);
    expect(markers).toBeInstanceOf(Array);
    for (const m of markers) {
      expect(m).toHaveProperty('type');
      expect(m).toHaveProperty('momentUTC');
      expect(m).toHaveProperty('body');
      expect(['ingress', 'station', 'eclipse']).toContain(m.type);
    }
  });

  it('produces at least one ingress or station for a 30-day window starting 2026-04-27', () => {
    const jd = swe.julday(2026, 4, 27, 18, SE_GREG_CAL);
    const markers = scanUpcomingMarkers(jd, 30);
    // The Moon enters a new sign every ~2.5 days, so a 30-day window guarantees several ingresses
    const interesting = markers.filter(m => m.type === 'ingress' || m.type === 'station');
    expect(interesting.length).toBeGreaterThan(0);
  });

  it('returns markers sorted chronologically', () => {
    const jd = swe.julday(2026, 4, 27, 18, SE_GREG_CAL);
    const markers = scanUpcomingMarkers(jd, 30);
    for (let i = 1; i < markers.length; i++) {
      expect(markers[i].momentUTC >= markers[i - 1].momentUTC).toBe(true);
    }
  });
});

describe('findEclipses (Phase 8 — replaces STUB, RED until plan 08-03)', () => {
  // Source: NASA / Wikipedia / timeanddate.com — total solar eclipse 2026-08-12 17:47:06 UTC
  it('Aug 12 2026 total solar eclipse appears in 2026-04-27 + 365-day window', () => {
    const startJD = swe.julday(2026, 4, 27, 0, SE_GREG_CAL);
    const eclipses = findEclipses(startJD, 365);
    const totalSolar = eclipses.find(
      (m) =>
        m.body === 'Sun' &&
        m.momentUTC.startsWith('2026-08-12') &&
        (m.detail?.toLowerCase().includes('total') ?? false),
    );
    expect(totalSolar).toBeDefined();
  });

  // Source: NASA / Wikipedia — annular solar eclipse 2026-02-17 12:13:06 UTC
  it('Feb 17 2026 annular solar eclipse appears in 2025-12-01 + 180-day window', () => {
    const startJD = swe.julday(2025, 12, 1, 0, SE_GREG_CAL);
    const eclipses = findEclipses(startJD, 180);
    const annular = eclipses.find(
      (m) =>
        m.body === 'Sun' &&
        m.momentUTC.startsWith('2026-02-17') &&
        (m.detail?.toLowerCase().includes('annular') ?? false),
    );
    expect(annular).toBeDefined();
  });

  // Greppable-symbol verification per ROADMAP §4 — `grep -r 'STUB_eclipses' src` zero results.
  // CURRENTLY RED (symbol still exists in markers.ts); flips GREEN when plan 08-03 deletes it.
  it('STUB_eclipses_REMOVE_IN_PHASE_8 export no longer present (deletion RED→GREEN)', () => {
    expect(markersModule).not.toHaveProperty('STUB_eclipses_REMOVE_IN_PHASE_8');
  });
});

describe('Sub-day station accuracy (Phase 8 — RED until plan 08-04 refineStationJD)', () => {
  // Source: astrovoice.ai / serenastro confirmed (RESEARCH §10 Astrodienst fixtures)
  // — Mercury direct station 2026-03-20 19:33 UTC at 8°29′ Pisces.
  it('Mercury 2026-03-20 19:33 UTC direct station — within ±1 hour', () => {
    const startJD = swe.julday(2026, 3, 15, 0, SE_GREG_CAL);
    const markers = scanUpcomingMarkers(startJD, 14);
    const merc = markers.find(
      (m) => m.body === 'Mercury' && m.type === 'station' && m.detail === 'station direct',
    );
    expect(merc).toBeDefined();
    const expected = new Date('2026-03-20T19:33:00Z').getTime();
    const actual = new Date(merc!.momentUTC).getTime();
    const diffMinutes = Math.abs(actual - expected) / (1000 * 60);
    expect(diffMinutes).toBeLessThanOrEqual(60);
  });

  // Source: almanac.com confirmed (RESEARCH §10 Astrodienst fixtures)
  // — Saturn direct station 2025-11-28 03:51 UTC at 25°09′ Pisces.
  it('Saturn 2025-11-28 03:51 UTC direct station — within ±1 hour', () => {
    const startJD = swe.julday(2025, 11, 20, 0, SE_GREG_CAL);
    const markers = scanUpcomingMarkers(startJD, 14);
    const sat = markers.find(
      (m) => m.body === 'Saturn' && m.type === 'station' && m.detail === 'station direct',
    );
    expect(sat).toBeDefined();
    const expected = new Date('2025-11-28T03:51:00Z').getTime();
    const actual = new Date(sat!.momentUTC).getTime();
    const diffMinutes = Math.abs(actual - expected) / (1000 * 60);
    expect(diffMinutes).toBeLessThanOrEqual(60);
  });
});
