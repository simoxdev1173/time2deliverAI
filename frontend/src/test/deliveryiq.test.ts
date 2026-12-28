import { describe, expect, it } from "vitest";

import {
  arrivalTime,
  checkDistance,
  computeBreakdown,
  estimateRange,
  haversineKm,
  CITY_CENTERS,
} from "@/lib/deliveryiq";

describe("estimate range", () => {
  it("shows the prediction plus or minus the model's ~3 min average error", () => {
    expect(estimateRange(27)).toEqual({ low: 23, high: 31 });
  });
  it("never goes below one minute", () => {
    expect(estimateRange(2).low).toBe(1);
  });
});

describe("arrival time", () => {
  it("adds the estimate to the departure time", () => {
    expect(arrivalTime("12:30", 27)).toEqual({ time: "12:57", nextDay: false });
  });
  it("flags an arrival after midnight", () => {
    expect(arrivalTime("23:50", 25)).toEqual({ time: "00:15", nextDay: true });
  });
});

describe("distance", () => {
  it("measures Casablanca to Rabat as the crow flies", () => {
    const km = haversineKm(CITY_CENTERS.Casablanca, CITY_CENTERS.Rabat);
    expect(km).toBeGreaterThan(85);
    expect(km).toBeLessThan(90);
  });
  it("accepts 0.05 to 50 km and warns outside the 1.47–20.97 km training range", () => {
    expect(checkDistance(0.04)).toBe("too_short");
    expect(checkDistance(50.1)).toBe("too_long");
    expect(checkDistance(1)).toBe("outside_training");
    expect(checkDistance(25)).toBe("outside_training");
    expect(checkDistance(6.2)).toBe("ok");
  });
});

describe("why this time", () => {
  it("compares the estimate with the model's answers for average conditions", () => {
    const factors = computeBreakdown({
      minutes: 27,
      trafficAll: [19, 27, 28, 34], // mean 27 → 0
      weatherAll: [27, 29, 29, 30, 31, 34], // mean 30 → −3
      referenceDistance: 31, // → −4
      defaultCourier: null,
    });
    expect(factors.map((f) => [f.key, f.delta])).toEqual([
      ["distance", -4],
      ["weather", -3],
      ["traffic", 0],
    ]);
  });
  it("adds the courier only when their details were changed", () => {
    const factors = computeBreakdown({
      minutes: 30,
      trafficAll: [30],
      weatherAll: [30],
      referenceDistance: 30,
      defaultCourier: 25,
    });
    expect(factors[0]).toEqual({ key: "courier", delta: 5 });
  });
});
