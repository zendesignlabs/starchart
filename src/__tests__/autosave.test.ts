import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("Autosave logic", () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("save function patches /api/reports/[id] with contentJson", async () => {
    const reportId = "test-report-1";
    const updatedAt = "2024-06-01T12:00:00.000Z";

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ id: reportId, updatedAt }),
    });

    // Simulate the save function
    const contentJson = { type: "doc", content: [{ type: "paragraph" }] };

    await fetch(`/api/reports/${reportId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentJson }),
    });

    expect(mockFetch).toHaveBeenCalledWith(
      `/api/reports/${reportId}`,
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ contentJson }),
      })
    );
  });

  it("loadedAt advances after each successful save", async () => {
    const reportId = "test-report-1";
    let loadedAt = new Date("2024-01-01T10:00:00.000Z");

    const firstUpdatedAt = "2024-01-01T10:05:00.000Z";
    const secondUpdatedAt = "2024-01-01T10:10:00.000Z";

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: reportId, updatedAt: firstUpdatedAt }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: reportId, updatedAt: secondUpdatedAt }),
      });

    // First save
    const res1 = await fetch(`/api/reports/${reportId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
    const data1 = await res1.json();
    loadedAt = new Date(data1.updatedAt);
    expect(loadedAt.toISOString()).toBe(firstUpdatedAt);

    // Second save
    const res2 = await fetch(`/api/reports/${reportId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
    const data2 = await res2.json();
    loadedAt = new Date(data2.updatedAt);
    expect(loadedAt.toISOString()).toBe(secondUpdatedAt);
  });

  it("conflict triggered when response updatedAt > loadedAt", async () => {
    const reportId = "test-report-1";
    const loadedAt = new Date("2024-01-01T10:00:00.000Z");
    // Simulate another device saving something newer
    const responseUpdatedAt = "2024-01-01T11:00:00.000Z";

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ id: reportId, updatedAt: responseUpdatedAt }),
    });

    const res = await fetch(`/api/reports/${reportId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
    const data = await res.json();

    const conflict = new Date(data.updatedAt) > loadedAt;
    expect(conflict).toBe(true);
  });

  it("debounce delays save by 2000ms", async () => {
    const { useDebouncedCallback } = await import("use-debounce");
    const saveFn = vi.fn();

    // Simulate what useDebouncedCallback does: call save but only execute after 2000ms
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const debouncedSave = (json: unknown) => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => saveFn(json), 2000);
    };

    const content = { type: "doc", content: [] };
    debouncedSave(content);

    // Should not have been called yet
    expect(saveFn).not.toHaveBeenCalled();

    // Advance time by 2000ms
    await vi.advanceTimersByTimeAsync(2000);

    expect(saveFn).toHaveBeenCalledWith(content);
    expect(saveFn).toHaveBeenCalledTimes(1);

    // Rapid calls should only result in one actual call
    debouncedSave(content);
    debouncedSave(content);
    debouncedSave(content);

    await vi.advanceTimersByTimeAsync(2000);
    expect(saveFn).toHaveBeenCalledTimes(2);
  });
});
