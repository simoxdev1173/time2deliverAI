import { describe, expect, it, vi } from "vitest";
import { getRouter } from "../router";

describe("SSR model cache", () => {
  it("reuses the server prediction after hydration without another model call", async () => {
    const server = getRouter();
    const browser = getRouter();
    const queryKey = ["estimate", { distanceKm: 6.2 }];
    const result = { ok: true, minutes: 18, modelId: "trained-model", breakdown: null };
    server.options.context.queryClient.setQueryData(queryKey, result);
    const state = await server.options.dehydrate!();
    await browser.options.hydrate!(state);
    const queryFn = vi.fn();
    expect(
      await browser.options.context.queryClient.fetchQuery({
        queryKey,
        queryFn,
        staleTime: 300_000,
      }),
    ).toEqual(result);
    expect(queryFn).not.toHaveBeenCalled();
  });
});
