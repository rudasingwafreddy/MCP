import { describe, expect, it, vi } from "vitest";
import { formatRemaining, getRemainingMs } from "./useCountdown";

describe("countdown helpers", () => {
  it("formats remaining time", () => {
    expect(formatRemaining(300_000)).toBe("5:00");
    expect(formatRemaining(61_000)).toBe("1:01");
    expect(formatRemaining(0)).toBe("0:00");
  });

  it("does not return negative remaining time", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

    expect(getRemainingMs("2025-01-01T00:00:00.000Z")).toBe(0);

    vi.useRealTimers();
  });
});
