import type { Analytics } from "./deliveryiq";

/**
 * Evaluation figures of the trained Time2Deliver AI model (holdout of 8,151 rows),
 * shown on the Analyses page when the model server cannot be reached.
 */
export const REFERENCE_ANALYTICS: Analytics = {
  source: "reference",
  rows: 41522,
  initialRows: 45593,
  testRows: 8151,
  mae: 3.14,
  r2: 0.82,
  models: [
    { name: "Histogram gradient boosting", mae: 3.14, rmse: 3.94, r2: 0.82 },
    { name: "Random forest", mae: 3.17, rmse: 3.99, r2: 0.82 },
    { name: "Linear regression", mae: 4.82, rmse: 6.08, r2: 0.58 },
    { name: "Median baseline", mae: 7.57, rmse: 9.4, r2: 0 },
  ],
  importance: [
    { key: "weather", value: 0.204 },
    { key: "traffic", value: 0.196 },
    { key: "distance_km", value: 0.161 },
    { key: "age", value: 0.142 },
    { key: "ratings", value: 0.119 },
    { key: "vehicle_condition", value: 0.105 },
    { key: "multiple_deliveries", value: 0.051 },
    { key: "festival", value: 0.013 },
    { key: "city", value: 0.005 },
    { key: "order_hour", value: 0.003 },
    { key: "vehicle", value: 0.0003 },
    { key: "order_type", value: 0 },
  ],
  traffic: [
    { key: "Low", minutes: 21.3 },
    { key: "Medium", minutes: 26.7 },
    { key: "High", minutes: 27.2 },
    { key: "Jam", minutes: 31.2 },
  ],
  weather: [
    { key: "Sunny", minutes: 21.9 },
    { key: "Sandstorms", minutes: 25.9 },
    { key: "Stormy", minutes: 25.9 },
    { key: "Windy", minutes: 26.1 },
    { key: "Cloudy", minutes: 28.9 },
    { key: "Fog", minutes: 29.0 },
  ],
  distribution: [
    { name: "10–15", count: 3386 },
    { name: "15–20", count: 7954 },
    { name: "20–25", count: 7441 },
    { name: "25–30", count: 9177 },
    { name: "30–35", count: 5506 },
    { name: "35–40", count: 3866 },
    { name: "40–45", count: 2549 },
    { name: "45–50", count: 1254 },
    { name: "50–55", count: 389 },
  ],
};
