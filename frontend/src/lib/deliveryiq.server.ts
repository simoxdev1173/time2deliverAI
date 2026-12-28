// Server-only: talks to the Time2Deliver AI FastAPI model server. Its address is the
// live server below, or the DELIVERYIQ_API_URL secret when set; the browser never calls it directly.
import { z } from "zod";

import { REFERENCE_ANALYTICS } from "./analytics-reference";
import {
  DEFAULT_COURIER,
  REFERENCE_DISTANCE_KM,
  TRAFFICS,
  WEATHERS,
  computeBreakdown,
  isCourierCustom,
  timeToHour,
  type Analytics,
  type EstimateResult,
  type Factor,
  type FailureReason,
  type ModelStatus,
  type PredictResult,
  type Scenario,
} from "./deliveryiq";

type ApiResponse = { ok: true; json: unknown } | { ok: false; reason: FailureReason };

/** Public address of the live Time2Deliver AI model server; DELIVERYIQ_API_URL overrides it. */
const DEFAULT_API_URL = "https://time2deliverai.onrender.com";

function baseUrl(): string | null {
  const raw = process.env["DELIVERYIQ_API_URL"]?.trim() || DEFAULT_API_URL;
  if (!raw || !/^https?:\/\//i.test(raw)) return null;
  return raw.replace(/\/+$/, "");
}

async function callApi(path: string, init?: RequestInit, timeoutMs = 75000): Promise<ApiResponse> {
  const base = baseUrl();
  if (!base) return { ok: false, reason: "not_configured" };
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      headers: { Accept: "application/json", ...init?.headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    console.error(`Time2Deliver AI API unreachable (${path}):`, error);
    return { ok: false, reason: "unreachable" };
  }
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error(`Time2Deliver AI API ${path} failed [${response.status}]: ${body.slice(0, 500)}`);
    if (response.status === 422) return { ok: false, reason: "invalid" };
    if (response.status === 503) return { ok: false, reason: "model_unavailable" };
    return { ok: false, reason: response.status >= 500 ? "unreachable" : "error" };
  }
  try {
    return { ok: true, json: await response.json() };
  } catch {
    return { ok: false, reason: "error" };
  }
}

const PredictionSchema = z.object({
  prediction_minutes: z.number().positive(),
  model_id: z.string(),
  warning: z.string().nullish(),
});

function toPayload(s: Scenario) {
  return {
    distance_km: s.distanceKm,
    weather: s.weather,
    traffic: s.traffic,
    vehicle: s.vehicle,
    order_hour: timeToHour(s.time),
    age: s.age,
    ratings: s.ratings,
    vehicle_condition: s.vehicleCondition,
    multiple_deliveries: s.multipleDeliveries,
    festival: s.festival ? "Yes" : "No",
    // Casablanca and Rabat are both large metropolitan areas.
    city: "Metropolitan",
    // The model gives the order type no weight, so it is not asked for.
    order_type: "Meal",
  };
}

export async function predict(scenario: Scenario, timeoutMs = 75000): Promise<PredictResult> {
  const res = await callApi(
    "/predict",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toPayload(scenario)),
    },
    timeoutMs,
  );
  if (!res.ok) return res;
  const parsed = PredictionSchema.safeParse(res.json);
  if (!parsed.success) return { ok: false, reason: "error" };
  return {
    ok: true,
    minutes: parsed.data.prediction_minutes,
    modelId: parsed.data.model_id,
    warning: parsed.data.warning ?? null,
  };
}

/** The main result must not wait for optional explanation requests. */
export async function estimate(scenario: Scenario): Promise<EstimateResult> {
  const main = await predict(scenario);
  return main.ok ? { ...main, breakdown: null } : main;
}

/** Requested separately, only when the user opens the explanation. */
export async function explain(scenario: Scenario): Promise<EstimateResult> {
  const main = await predict(scenario, 8000);
  if (!main.ok) return main;

  const minutesOf = async (variant: Scenario): Promise<number> => {
    const r = await predict(variant, 8000);
    if (!r.ok) throw new Error(r.reason);
    return r.minutes;
  };

  let breakdown: Factor[] | null = null;
  try {
    const [trafficAll, weatherAll, referenceDistance, defaultCourier] = await Promise.all([
      Promise.all(
        TRAFFICS.map((traffic) =>
          traffic === scenario.traffic ? main.minutes : minutesOf({ ...scenario, traffic }),
        ),
      ),
      Promise.all(
        WEATHERS.map((weather) =>
          weather === scenario.weather ? main.minutes : minutesOf({ ...scenario, weather }),
        ),
      ),
      minutesOf({ ...scenario, distanceKm: REFERENCE_DISTANCE_KM }),
      isCourierCustom(scenario) ? minutesOf({ ...scenario, ...DEFAULT_COURIER }) : null,
    ]);
    breakdown = computeBreakdown({
      minutes: main.minutes,
      trafficAll,
      weatherAll,
      referenceDistance,
      defaultCourier,
    });
  } catch (error) {
    console.error("Time2Deliver AI breakdown unavailable:", error);
  }

  return { ...main, breakdown };
}

export async function modelStatus(): Promise<ModelStatus> {
  const res = await callApi("/health", undefined, 60000);
  if (!res.ok) {
    return res.reason === "not_configured"
      ? "not_configured"
      : res.reason === "model_unavailable"
        ? "model_unavailable"
        : "unreachable";
  }
  const parsed = z.object({ model_available: z.boolean() }).safeParse(res.json);
  return parsed.success && parsed.data.model_available ? "connected" : "model_unavailable";
}

const Score = z.object({ name: z.string(), mae: z.number(), rmse: z.number(), r2: z.number() });
const AnalyticsSchema = z.object({
  rows: z.number(),
  test_rows: z.number(),
  metrics: z.object({ mae: z.number(), r2: z.number() }),
  comparison: z.array(Score).min(1),
  feature_importance: z.array(z.object({ name: z.string(), importance: z.number() })).min(1),
  traffic: z.array(z.object({ name: z.string(), minutes: z.number() })).min(1),
  weather: z.array(z.object({ name: z.string(), minutes: z.number() })).min(1),
  distribution: z.array(z.object({ name: z.string(), count: z.number() })),
  cleaning: z.record(z.string(), z.number()).optional(),
});

export async function analytics(): Promise<Analytics> {
  const res = await callApi("/analytics", undefined, 60000);
  if (!res.ok) return REFERENCE_ANALYTICS;
  const parsed = AnalyticsSchema.safeParse(res.json);
  if (!parsed.success) {
    console.error("Time2Deliver AI /analytics has an unexpected shape:", parsed.error.message);
    return REFERENCE_ANALYTICS;
  }
  const d = parsed.data;
  return {
    source: "live",
    rows: d.rows,
    initialRows: d.cleaning?.["Lignes initiales"] ?? null,
    testRows: d.test_rows,
    mae: d.metrics.mae,
    r2: d.metrics.r2,
    models: d.comparison,
    importance: d.feature_importance.map((f) => ({ key: f.name, value: f.importance })),
    traffic: d.traffic.map((t) => ({ key: t.name, minutes: t.minutes })),
    weather: d.weather.map((w) => ({ key: w.name, minutes: w.minutes })),
    distribution: d.distribution.filter((b) => b.count > 0),
  };
}
