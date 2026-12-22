import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {} }));

describe("elapsedSeconds", async () => {
  const { elapsedSeconds } = await import("./plays");
  const startedAt = new Date("2026-12-21T18:00:00Z");

  it("counts from the start", () => {
    expect(elapsedSeconds({ startedAt, pausedAt: null, pausedSeconds: 0 }, new Date("2026-12-21T19:42:10Z"))).toBe(6130);
  });
  it("subtracts finished pauses", () => {
    expect(elapsedSeconds({ startedAt, pausedAt: null, pausedSeconds: 600 }, new Date("2026-12-21T19:00:00Z"))).toBe(3000);
  });
  it("freezes while paused", () => {
    const pausedAt = new Date("2026-12-21T18:30:00Z");
    expect(elapsedSeconds({ startedAt, pausedAt, pausedSeconds: 0 }, new Date("2026-12-21T20:00:00Z"))).toBe(1800);
  });
  it("is zero without a start", () => {
    expect(elapsedSeconds({ startedAt: null, pausedAt: null, pausedSeconds: 0 })).toBe(0);
  });
});
