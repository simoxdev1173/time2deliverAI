import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { API_LIMITS, TRAFFICS, VEHICLES, WEATHERS } from "./deliveryiq";
import { analytics, estimate, explain, modelStatus, predict } from "./deliveryiq.server";

const ScenarioSchema = z.object({
  distanceKm: z.number().min(API_LIMITS.distance.min).max(API_LIMITS.distance.max),
  weather: z.enum(WEATHERS),
  traffic: z.enum(TRAFFICS),
  vehicle: z.enum(VEHICLES),
  time: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  age: z.number().int().min(API_LIMITS.age.min).max(API_LIMITS.age.max),
  ratings: z.number().min(API_LIMITS.ratings.min).max(API_LIMITS.ratings.max),
  vehicleCondition: z.number().int().min(0).max(3),
  multipleDeliveries: z.number().int().min(0).max(3),
  festival: z.boolean(),
});

/** Fast estimate; optional explanation is a separate request. */
export const getEstimate = createServerFn({ method: "POST" })
  .inputValidator((d) => ScenarioSchema.parse(d))
  .handler(async ({ data }) => estimate(data));

export const getExplanation = createServerFn({ method: "POST" })
  .inputValidator((d) => ScenarioSchema.parse(d))
  .handler(async ({ data }) => explain(data));

/** A single prediction, used to compare another scenario. */
export const getPrediction = createServerFn({ method: "POST" })
  .inputValidator((d) => ScenarioSchema.parse(d))
  .handler(async ({ data }) => predict(data));

export const getModelStatus = createServerFn({ method: "GET" }).handler(async () => modelStatus());

export const getAnalytics = createServerFn({ method: "GET" }).handler(async () => analytics());
