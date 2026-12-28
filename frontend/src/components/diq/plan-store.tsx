import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import {
  CITIES,
  DEFAULT_CONDITIONS,
  DEFAULT_COURIER,
  TRAFFICS,
  VEHICLES,
  WEATHERS,
  clampCourier,
  isOneOf,
  isTime,
  type CityName,
  type CourierDetails,
  type LatLng,
  type Traffic,
  type Vehicle,
  type Weather,
} from "@/lib/deliveryiq";

export type PlanState = {
  city: CityName;
  a: LatLng | null;
  b: LatLng | null;
  /** Distance typed by hand instead of measured on the map. */
  manual: boolean;
  manualKm: string;
  weather: Weather;
  traffic: Traffic;
  vehicle: Vehicle;
  /** Departure "HH:MM"; null means "now". */
  time: string | null;
  courier: CourierDetails;
};

const INITIAL: PlanState = {
  city: "Casablanca",
  a: null,
  b: null,
  manual: false,
  manualKm: "",
  ...DEFAULT_CONDITIONS,
  time: null,
  courier: DEFAULT_COURIER,
};

const KEY = "deliveryiq-plan-v1";

type PlanContext = {
  plan: PlanState;
  update: (patch: Partial<PlanState>) => void;
  /** Start a fresh delivery, keeping the city. */
  reset: () => void;
};
const Ctx = createContext<PlanContext | null>(null);

const point = (v: unknown): LatLng | null => {
  if (typeof v !== "object" || v === null) return null;
  const { lat, lng } = v as Record<string, unknown>;
  return typeof lat === "number" && typeof lng === "number" ? { lat, lng } : null;
};

function restore(raw: string | null): PlanState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const c = (v["courier"] ?? {}) as Record<string, unknown>;
    const num = (x: unknown, fallback: number) => (typeof x === "number" ? x : fallback);
    return {
      city: isOneOf(CITIES, v["city"]) ? v["city"] : INITIAL.city,
      a: point(v["a"]),
      b: point(v["b"]),
      manual: v["manual"] === true,
      manualKm: typeof v["manualKm"] === "string" ? v["manualKm"] : "",
      weather: isOneOf(WEATHERS, v["weather"]) ? v["weather"] : INITIAL.weather,
      traffic: isOneOf(TRAFFICS, v["traffic"]) ? v["traffic"] : INITIAL.traffic,
      vehicle: isOneOf(VEHICLES, v["vehicle"]) ? v["vehicle"] : INITIAL.vehicle,
      time: isTime(v["time"]) ? v["time"] : null,
      courier: clampCourier({
        age: num(c["age"], DEFAULT_COURIER.age),
        ratings: num(c["ratings"], DEFAULT_COURIER.ratings),
        vehicleCondition: num(c["vehicleCondition"], DEFAULT_COURIER.vehicleCondition),
        multipleDeliveries: num(c["multipleDeliveries"], DEFAULT_COURIER.multipleDeliveries),
        festival: c["festival"] === true,
      }),
    };
  } catch {
    return null;
  }
}

/** The delivery being planned. Kept for the browser tab so going back keeps the points. */
export function PlanProvider({ children }: { children: ReactNode }) {
  const [plan, setPlan] = useState<PlanState>(INITIAL);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const saved = restore(window.sessionStorage.getItem(KEY));
    if (saved) setPlan(saved);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) window.sessionStorage.setItem(KEY, JSON.stringify(plan));
  }, [plan, loaded]);

  const update = useCallback((patch: Partial<PlanState>) => {
    setPlan((prev) => ({ ...prev, ...patch }));
  }, []);
  const reset = useCallback(() => {
    setPlan((prev) => ({ ...INITIAL, city: prev.city }));
  }, []);

  const value = useMemo(() => ({ plan, update, reset }), [plan, update, reset]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlan(): PlanContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePlan must be used inside PlanProvider");
  return ctx;
}
