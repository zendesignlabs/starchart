import { describe, it, expect } from 'vitest';
import { generateNatalSVG } from '../../lib/chart-svg.js';
import type { ChartData } from '../../types.js';

// Minimal mock ChartData: 12 positions with distinct longitudes (0, 30, 60, ... 330)
const mockChartData: ChartData = {
  positions: [
    'Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter',
    'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Chiron', 'NNode',
  ].map((name, i) => ({
    name,
    longitude: i * 30,
    latitude: 0,
    speed: 1,
    retrograde: false,
  })),
  houses: {
    cusps: [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330],
    asc: 0,
    mc: 90,
  },
  aspects: [],
  calculatedAt: new Date().toISOString(),
};

describe('generateNatalSVG', () => {
  it('returns a non-empty string for valid ChartData', async () => {
    const result = await generateNatalSVG(mockChartData);
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('returned string starts with <svg (case-insensitive)', async () => {
    const result = await generateNatalSVG(mockChartData);
    expect(result.toLowerCase().trimStart()).toMatch(/^<svg/);
  });

  it('returned string contains 600 (the width/height)', async () => {
    const result = await generateNatalSVG(mockChartData);
    expect(result).toContain('600');
  });

  it('does not throw when called with valid ChartData', async () => {
    await expect(generateNatalSVG(mockChartData)).resolves.not.toThrow();
  });
});
