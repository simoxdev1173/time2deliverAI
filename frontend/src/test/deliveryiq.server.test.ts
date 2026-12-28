// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_COURIER, type Scenario } from "../lib/deliveryiq";
import { estimate, explain, modelStatus, predict } from "../lib/deliveryiq.server";

const scenario: Scenario = {
  distanceKm: 6.2,
  weather: "Sunny",
  traffic: "Medium",
  vehicle: "scooter",
  time: "12:30",
  ...DEFAULT_COURIER,
};
const fetchMock = vi.fn<typeof fetch>();
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.stubEnv("DELIVERYIQ_API_URL", "https://model.example/");
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

describe("model API integration", () => {
  it("maps every form field and uses the actual model response", async () => {
    fetchMock.mockResolvedValue(
      reply({ prediction_minutes: 18, model_id: "trained-model", warning: null }),
    );
    expect(await predict(scenario)).toEqual({
      ok: true,
      minutes: 18,
      modelId: "trained-model",
      warning: null,
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://model.example/predict");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({
      distance_km: 6.2,
      weather: "Sunny",
      traffic: "Medium",
      vehicle: "scooter",
      order_hour: 12.5,
      age: 30,
      ratings: 4.5,
      vehicle_condition: 1,
      multiple_deliveries: 0,
      festival: "No",
      city: "Metropolitan",
      order_type: "Meal",
    });
  });

  it.each([
    [422, "invalid"],
    [503, "model_unavailable"],
    [500, "unreachable"],
  ] as const)("handles HTTP %i without inventing an estimate", async (status, reason) => {
    fetchMock.mockResolvedValue(reply({}, status));
    expect(await predict(scenario)).toEqual({ ok: false, reason });
  });

  it("handles a network timeout", async () => {
    fetchMock.mockRejectedValue(new DOMException("Timed out", "TimeoutError"));
    expect(await predict(scenario)).toEqual({ ok: false, reason: "unreachable" });
  });

  it("rejects malformed model output", async () => {
    fetchMock.mockResolvedValue(reply({ prediction_minutes: -1, model_id: "bad" }));
    expect(await predict(scenario)).toEqual({ ok: false, reason: "error" });
  });

  it("returns the estimate after exactly one API request", async () => {
    fetchMock.mockResolvedValueOnce(reply({ prediction_minutes: 18, model_id: "trained-model" }));
    fetchMock.mockResolvedValue(reply({}, 503));
    expect(await estimate(scenario)).toEqual({
      ok: true,
      minutes: 18,
      modelId: "trained-model",
      warning: null,
      breakdown: null,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("preserves the prediction if optional explanation requests fail", async () => {
    fetchMock.mockResolvedValueOnce(reply({ prediction_minutes: 18, model_id: "trained-model" }));
    fetchMock.mockResolvedValue(reply({}, 503));
    expect(await explain(scenario)).toMatchObject({ ok: true, minutes: 18, breakdown: null });
    expect(fetchMock).toHaveBeenCalledTimes(10);
  });

  it("reports a connected model only when it is loaded", async () => {
    fetchMock.mockResolvedValueOnce(reply({ model_available: true }));
    expect(await modelStatus()).toBe("connected");
    fetchMock.mockResolvedValueOnce(reply({ model_available: false }));
    expect(await modelStatus()).toBe("model_unavailable");
  });
});
