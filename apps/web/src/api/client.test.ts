import { describe, expect, it, vi } from "vitest";
import { reserveProduct } from "./client";

describe("api client", () => {
  it("surfaces API errors", async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value)
    });
    vi.stubGlobal("fetch", async () =>
      new Response(
        JSON.stringify({
          error: {
            code: "INSUFFICIENT_STOCK",
            message: "Not enough stock available"
          }
        }),
        { status: 409, headers: { "content-type": "application/json" } }
      )
    );

    await expect(reserveProduct("p1")).rejects.toThrow(
      "Not enough stock available"
    );

    vi.unstubAllGlobals();
  });
});
