// Shared, client-safe Time2Deliver AI domain: API values, French labels and pure helpers.

export const WEATHERS = ["Sunny", "Cloudy", "Windy", "Fog", "Stormy", "Sandstorms"] as const;
export const TRAFFICS = ["Low", "Medium", "High", "Jam"] as const;
export const VEHICLES = ["scooter", "motorcycle", "electric_scooter", "bicycle"] as const;
export const CITIES = ["Casablanca", "Rabat"] as const;

export type Weather = (typeof WEATHERS)[number];
export type Traffic = (typeof TRAFFICS)[number];
export type Vehicle = (typeof VEHICLES)[number];
export type CityName = (typeof CITIES)[number];
export type LatLng = { lat: number; lng: number };

export const CITY_CENTERS: Record<CityName, LatLng> = {
  Casablanca: { lat: 33.5922, lng: -7.6184 },
  Rabat: { lat: 34.0209, lng: -6.8416 },
};

export const WEATHER_LABELS: Record<Weather, string> = {
  Sunny: "Ensoleillé",
  Cloudy: "Nuageux",
  Windy: "Venteux",
  Fog: "Brouillard",
  Stormy: "Orageux",
  Sandstorms: "Tempête de sable",
};
export const WEATHER_PHRASES: Record<Weather, string> = {
  Sunny: "Ciel ensoleillé",
  Cloudy: "Ciel nuageux",
  Windy: "Temps venteux",
  Fog: "Brouillard",
  Stormy: "Temps orageux",
  Sandstorms: "Tempête de sable",
};
export const TRAFFIC_LABELS: Record<Traffic, string> = {
  Low: "Fluide",
  Medium: "Moyen",
  High: "Dense",
  Jam: "Bouchon",
};
export const TRAFFIC_PHRASES: Record<Traffic, string> = {
  Low: "Trafic fluide",
  Medium: "Trafic moyen",
  High: "Trafic dense",
  Jam: "Bouchons",
};
export const VEHICLE_LABELS: Record<Vehicle, string> = {
  scooter: "Scooter",
  motorcycle: "Moto",
  electric_scooter: "Scooter électrique",
  bicycle: "Vélo",
};

/** Limits the model API accepts. */
export const API_LIMITS = {
  distance: { min: 0.05, max: 50 },
  age: { min: 18, max: 65 },
  ratings: { min: 1, max: 5 },
  vehicleCondition: { min: 0, max: 3 },
  multipleDeliveries: { min: 0, max: 3 },
} as const;

/** Distances the model saw during training; outside, estimates are less reliable. */
export const TRAINING_DISTANCE = { min: 1.47, max: 20.97 } as const;
/** Average error of the selected model on the holdout set, in minutes. */
export const MODEL_MAE = 3.14;
/** Average delivery distance in the training data, used as the reference for the breakdown. */
export const REFERENCE_DISTANCE_KM = 9;

export type CourierDetails = {
  age: number;
  ratings: number;
  vehicleCondition: number;
  multipleDeliveries: number;
  festival: boolean;
};
export const DEFAULT_COURIER: CourierDetails = {
  age: 30,
  ratings: 4.5,
  vehicleCondition: 1,
  multipleDeliveries: 0,
  festival: false,
};

export type Scenario = CourierDetails & {
  distanceKm: number;
  weather: Weather;
  traffic: Traffic;
  vehicle: Vehicle;
  /** Departure time, "HH:MM", in Casablanca time. */
  time: string;
};

export const DEFAULT_CONDITIONS = {
  weather: "Sunny" as Weather,
  traffic: "Medium" as Traffic,
  vehicle: "scooter" as Vehicle,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

export function isCourierCustom(c: CourierDetails): boolean {
  return (
    c.age !== DEFAULT_COURIER.age ||
    c.ratings !== DEFAULT_COURIER.ratings ||
    c.vehicleCondition !== DEFAULT_COURIER.vehicleCondition ||
    c.multipleDeliveries !== DEFAULT_COURIER.multipleDeliveries ||
    c.festival !== DEFAULT_COURIER.festival
  );
}

export function clampCourier(c: CourierDetails): CourierDetails {
  return {
    age: Math.round(clamp(c.age, API_LIMITS.age.min, API_LIMITS.age.max)),
    ratings: Math.round(clamp(c.ratings, API_LIMITS.ratings.min, API_LIMITS.ratings.max) * 10) / 10,
    vehicleCondition: Math.round(clamp(c.vehicleCondition, 0, 3)),
    multipleDeliveries: Math.round(clamp(c.multipleDeliveries, 0, 3)),
    festival: c.festival,
  };
}

/** Great-circle distance in km (the model was trained on Haversine distance, not road distance). */
export function haversineKm(a: LatLng, b: LatLng): number {
  const rad = (v: number) => (v * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export type DistanceCheck = "ok" | "too_short" | "too_long" | "outside_training";
export function checkDistance(km: number): DistanceCheck {
  if (!Number.isFinite(km) || km < API_LIMITS.distance.min) return "too_short";
  if (km > API_LIMITS.distance.max) return "too_long";
  if (km < TRAINING_DISTANCE.min || km > TRAINING_DISTANCE.max) return "outside_training";
  return "ok";
}

/** The estimate shown as a range: the prediction plus or minus the model's average error. */
export function estimateRange(minutes: number, mae: number = MODEL_MAE) {
  return { low: Math.max(1, Math.floor(minutes - mae)), high: Math.ceil(minutes + mae) };
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
export function isTime(value: unknown): value is string {
  return typeof value === "string" && TIME_RE.test(value);
}
export function timeToHour(time: string): number {
  const m = TIME_RE.exec(time);
  if (!m) return 12;
  return Number(m[1]) + Number(m[2]) / 60;
}
/** Arrival clock time for a departure "HH:MM" plus a duration; nextDay when it passes midnight. */
export function arrivalTime(time: string, minutes: number): { time: string; nextDay: boolean } {
  const start = Math.round(timeToHour(time) * 60);
  const total = start + Math.round(minutes);
  const wrapped = ((total % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, "0");
  const mm = String(wrapped % 60).padStart(2, "0");
  return { time: `${hh}:${mm}`, nextDay: total >= 1440 };
}
/** Current wall-clock time in Morocco, whatever the visitor's own timezone. */
export function nowInCasablanca(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Casablanca",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("hour")}:${get("minute")}`;
}

export const formatKm = (km: number) =>
  `${km.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
/** French number; the narrow no-break space is swapped for a plain one the display font can draw. */
export const formatNumber = (value: number, digits = 0) =>
  value
    .toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits })
    .replace(/\u202f/g, "\u00a0");
export function formatDelta(delta: number): string {
  const rounded = Math.round(delta);
  if (rounded === 0) return "≈ 0 min";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded)} min`;
}

// ---- "Pourquoi ce temps ?" ---------------------------------------------------

export type FactorKey = "traffic" | "distance" | "weather" | "courier";
export type Factor = { key: FactorKey; delta: number };

const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;

/**
 * How much each factor moves this estimate. Every number comes from the model:
 * traffic and weather are compared with the average of the model's answers across all
 * their options, distance with the reference distance, courier details with the defaults.
 */
export function computeBreakdown(input: {
  minutes: number;
  trafficAll: number[];
  weatherAll: number[];
  referenceDistance: number;
  defaultCourier: number | null;
}): Factor[] {
  const factors: Factor[] = [
    { key: "traffic", delta: input.minutes - mean(input.trafficAll) },
    { key: "distance", delta: input.minutes - input.referenceDistance },
    { key: "weather", delta: input.minutes - mean(input.weatherAll) },
  ];
  if (input.defaultCourier !== null) {
    factors.push({ key: "courier", delta: input.minutes - input.defaultCourier });
  }
  return factors.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

export type FailureReason =
  "not_configured" | "unreachable" | "model_unavailable" | "invalid" | "error";

export type EstimateResult =
  | {
      ok: true;
      minutes: number;
      modelId: string;
      warning: string | null;
      breakdown: Factor[] | null;
    }
  | { ok: false; reason: FailureReason };

export type PredictResult =
  { ok: true; minutes: number; modelId: string; warning: string | null }
  | { ok: false; reason: FailureReason };

export type ModelStatus = "connected" | "not_configured" | "unreachable" | "model_unavailable";

// ---- Analytics ---------------------------------------------------------------

export type ModelScore = { name: string; mae: number; rmse: number; r2: number };
export type Analytics = {
  source: "live" | "reference";
  rows: number;
  initialRows: number | null;
  testRows: number;
  mae: number;
  r2: number;
  models: ModelScore[];
  importance: { key: string; value: number }[];
  traffic: { key: string; minutes: number }[];
  weather: { key: string; minutes: number }[];
  distribution: { name: string; count: number }[];
};

export const FEATURE_LABELS: Record<string, string> = {
  weather: "Météo",
  traffic: "Trafic",
  distance_km: "Distance",
  age: "Âge du livreur",
  ratings: "Note du livreur",
  vehicle_condition: "État du véhicule",
  multiple_deliveries: "Livraisons simultanées",
  festival: "Jour de fête",
  city: "Type de ville",
  order_hour: "Heure de commande",
  vehicle: "Véhicule",
  order_type: "Type de commande",
};

export function modelLabel(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("gradient")) return "Gradient boosting";
  if (n.includes("forêt") || n.includes("forest")) return "Forêt aléatoire";
  if (n.includes("linéaire") || n.includes("linear")) return "Régression linéaire";
  if (n.includes("median") || n.includes("médian")) return "Référence médiane";
  return name;
}
