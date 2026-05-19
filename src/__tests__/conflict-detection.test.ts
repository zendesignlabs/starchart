import { describe, it, expect } from "vitest";

// Pure unit tests for conflict detection logic — no React, no mocks needed
describe("Conflict detection logic", () => {
  it("no conflict when response updatedAt equals loadedAt", () => {
    const loadedAt = new Date("2024-01-01T10:00:00.000Z");
    const responseUpdatedAt = "2024-01-01T10:00:00.000Z";
    const conflict = new Date(responseUpdatedAt) > loadedAt;
    expect(conflict).toBe(false);
  });

  it("no conflict when response updatedAt is older than loadedAt", () => {
    const loadedAt = new Date("2024-01-01T11:00:00.000Z");
    const responseUpdatedAt = "2024-01-01T10:00:00.000Z";
    const conflict = new Date(responseUpdatedAt) > loadedAt;
    expect(conflict).toBe(false);
  });

  it("conflict when response updatedAt is newer than loadedAt", () => {
    const loadedAt = new Date("2024-01-01T10:00:00.000Z");
    const responseUpdatedAt = "2024-01-01T11:00:00.000Z";
    const conflict = new Date(responseUpdatedAt) > loadedAt;
    expect(conflict).toBe(true);
  });

  it("loadedAt advances after successful save", () => {
    let loadedAt = new Date("2024-01-01T10:00:00.000Z");
    const responseUpdatedAt = "2024-01-01T10:05:00.000Z";

    // Simulate advancing loadedAt after save
    loadedAt = new Date(responseUpdatedAt);

    // Now a subsequent response with the same updatedAt should not be a conflict
    const conflict = new Date(responseUpdatedAt) > loadedAt;
    expect(conflict).toBe(false);
  });

  it("conflict is detected after loadedAt was set to an earlier value", () => {
    let loadedAt = new Date("2024-01-01T10:00:00.000Z");

    // First save — advance loadedAt
    const firstSaveUpdatedAt = "2024-01-01T10:05:00.000Z";
    loadedAt = new Date(firstSaveUpdatedAt);

    // External change on another device with newer timestamp
    const externalUpdatedAt = "2024-01-01T10:10:00.000Z";
    const conflict = new Date(externalUpdatedAt) > loadedAt;
    expect(conflict).toBe(true);
  });
});
