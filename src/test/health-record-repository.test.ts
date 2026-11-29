import { describe, expect, it } from "vitest";

import { mapHealthRecord } from "@/lib/health/repository";

describe("health record mapping", () => {
  it("keeps the confirmed value, unit, meal context, and timestamp", () => {
    const result = mapHealthRecord({
      id: "record-1",
      measurement_type: "blood_glucose",
      value: 180,
      unit: "mg/dL",
      meal_context: "post-meal",
      recorded_at: "2026-11-29T06:00:00.000Z",
    });

    expect(result).toEqual({
      id: "record-1",
      type: "Blood glucose",
      value: 180,
      unit: "mg/dL",
      context: "post-meal",
      recordedAt: "2026-11-29T06:00:00.000Z",
    });
  });
});