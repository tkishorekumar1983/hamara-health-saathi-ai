import { describe, expect, it } from "vitest";
import { summaryRangeSchema, summarizeMeasurementGroups, validateVisitSummary } from "@/lib/health/visit-summary";
import type { HealthRecord } from "@/lib/health/repository";

const reading = (value: number, context: HealthRecord["context"], unit: HealthRecord["unit"], date: string): HealthRecord => ({ id: date, type: "Blood glucose", value, context, unit, recordedAt: date });

describe("clinician visit summaries", () => {
  it("keeps different meal contexts and units separate", () => {
    const groups = summarizeMeasurementGroups([
      reading(100, "fasting", "mg/dL", "2026-11-01T06:00:00Z"),
      reading(120, "fasting", "mg/dL", "2026-11-03T06:00:00Z"),
      reading(180, "post-meal", "mg/dL", "2026-11-02T06:00:00Z"),
      reading(6, "fasting", "mmol/L", "2026-11-02T06:00:00Z"),
    ]);
    expect(groups).toHaveLength(3);
    expect(groups[0]).toMatchObject({ count: 2, minimum: 100, maximum: 120, average: 110, firstValue: 100, lastValue: 120 });
    expect(groups[1]).toMatchObject({ context: "post-meal", average: 180 });
    expect(groups[2]).toMatchObject({ unit: "mmol/L", average: 6 });
  });
  it("rejects diagnostic output", () => {
    expect(() => validateVisitSummary({ observations: ["These readings indicate diabetes."], limitations: ["Limited data."] })).toThrow();
  });
  it("rejects treatment advice", () => {
    expect(() => validateVisitSummary({ observations: ["Increase your insulin dose."], limitations: ["Limited data."] })).toThrow();
  });
  it("accepts descriptive numeric observations without diagnosis", () => {
    expect(validateVisitSummary({ observations: ["Two fasting readings ranged from 100 to 120 mg/dL."], limitations: ["Two readings cannot establish a trend."] }).observations).toHaveLength(1);
  });
  it("rejects reversed date ranges", () => {
    expect(summaryRangeSchema.safeParse({ from: "2026-11-05T00:00:00Z", to: "2026-11-01T00:00:00Z" }).success).toBe(false);
  });
});