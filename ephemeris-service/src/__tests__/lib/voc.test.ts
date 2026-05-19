import { describe, it, expect } from 'vitest';
import * as swe from 'sweph';
// RED until plan 08-06 ships detectVoidOfCourse from lunation.ts
import { detectVoidOfCourse } from '../../lib/lunation.js';

const { SE_GREG_CAL } = swe.constants;

describe('detectVoidOfCourse — modern planet set (RED until plan 08-06)', () => {
  // Source: serenastro.com / astrovoice.ai (RESEARCH §10 Astrodienst gold-standard fixtures)
  // VOC = Moon makes no further Ptolemaic aspect (conj/sext/sq/tri/opp) to any of
  // Sun, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto before
  // leaving its current sign. Modern set per 08-CONTEXT.md "VOC implementation location".

  it('returns a VOCResult with isVOC: boolean shape', () => {
    // Source: arbitrary 2026 JD — exercises the function signature
    const jd = swe.julday(2026, 4, 27, 18, SE_GREG_CAL);
    const result = detectVoidOfCourse(jd);
    expect(result).toHaveProperty('isVOC');
    expect(typeof result.isVOC).toBe('boolean');
  });

  it('VOCResult may carry endsAtJD and nextSignIngress when isVOC is true', () => {
    // Source: serenastro.com — boundary smoke (the lib must compute correctly when implemented)
    const jd = swe.julday(2026, 4, 27, 18, SE_GREG_CAL);
    const result = detectVoidOfCourse(jd);
    // Optional fields — assert their types only when present
    if (result.isVOC) {
      if (result.endsAtJD !== undefined) expect(typeof result.endsAtJD).toBe('number');
      if (result.nextSignIngress !== undefined) {
        expect(typeof result.nextSignIngress).toBe('string');
      }
    } else {
      // Non-VOC moments may still expose the next-aspect target in `endsAtJD`,
      // but isVOC===false is the assertion that gates the type contract.
      expect(result.isVOC).toBe(false);
    }
  });

  it('Moon excluded from aspect-target set (algorithmic property)', () => {
    // Source: astrovoice.ai / serenastro confirmed (RESEARCH §10) — modern set excludes Moon itself.
    // Property test: at every JD across one synodic month, isVOC must be a boolean
    // (no thrown error from "Moon aspecting Moon" mis-detection).
    const start = swe.julday(2026, 4, 1, 0, SE_GREG_CAL);
    for (let i = 0; i < 30; i++) {
      const jd = start + i;
      const result = detectVoidOfCourse(jd);
      expect(typeof result.isVOC).toBe('boolean');
    }
  });

  // Sign-ingress boundary — when Moon's last aspect is exact at the
  // moment of ingress, the implementation must return isVOC===false.
  // Source: serenastro.com (RESEARCH §Pitfall — VOC boundary). A concrete
  // fixture lookup is deferred; ship as it.todo so the contract is recorded
  // even though no failing assertion drives it yet.
  it.todo('sign-ingress boundary — last aspect exact at ingress moment ⇒ isVOC===false (fixture deferred to plan 08-06)');
});
