import { z } from "zod";
import type { HealthRecord } from "./repository";

export const summaryRangeSchema = z.object({
  from: z.iso.datetime(),
  to: z.iso.datetime(),
}).refine((range) => Date.parse(range.from) < Date.parse(range.to), {
  message: "Choose a valid start and end date.",
});

export const summaryOutputSchema = z.object({
  observations: z.array(z.string().min(1).max(800)).min(1).max(8),
  limitations: z.array(z.string().min(1).max(800)).min(1).max(4),
}).strict();

export function summarizeMeasurementGroups(records: HealthRecord[]) {
  const groups = new Map<string, HealthRecord[]>();
  for (const record of records) {
    const key = `${record.context}:${record.unit}`;
    const group = groups.get(key) ?? [];
    group.push(record);
    groups.set(key, group);
  }
  return Array.from(groups.values()).map((group) => {
    const ordered = [...group].sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt));
    const first = ordered[0];
    const last = ordered.at(-1);
    if (!first || !last) throw new Error("No readings in group.");
    const values = ordered.map((reading) => reading.value);
    return {
      context: first.context,
      unit: first.unit,
      count: ordered.length,
      minimum: Math.min(...values),
      maximum: Math.max(...values),
      average: Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)),
      firstValue: first.value,
      lastValue: last.value,
      daily: Array.from(new Set(ordered.map((r) => r.recordedAt.slice(0, 10)))).map((date) => {
        const readings = ordered.filter((r) => r.recordedAt.startsWith(date));
        return { date, count: readings.length, average: Number((readings.reduce((sum, r) => sum + r.value, 0) / readings.length).toFixed(2)) };
      }),
    };
  });
}

export const VISIT_SUMMARY_INSTRUCTIONS = `Write a short clinician-visit summary in plain English using only supplied blood glucose statistics.
Describe numeric patterns over time, ranges, averages, and first/last differences. Keep fasting and post-meal groups and different units separate. Never convert units or compare unlike groups. A first/last difference alone does not establish a trend. With one reading, explicitly say there is not enough data for a trend. Daily dates are UTC.
Do not diagnose, name diseases, classify readings as high/low/normal/abnormal, apply clinical thresholds, recommend treatment, medicines, diet, doses, or medical actions. Do not infer causes or invent measurements. Mention sparse or uneven sampling and that recorded measurements alone cannot establish health status. No patient identifiers are provided; do not invent any. Return only the required JSON observations and limitations.`;

export function validateVisitSummary(value: unknown) {
  const summary = summaryOutputSchema.parse(value);
  // Fail closed if an unexpected model response contains diagnostic or treatment language.
  const prohibited = /\b(diabet\w*|diagnos\w*|hypoglyc\w*|hyperglyc\w*|insulin|medicat\w*|prescri\w*|treat\w*|dosage|doses?|abnormal|normal|danger\w*|should|recommend\w*)\b/i;
  if (prohibited.test([...summary.observations, ...summary.limitations].join(" "))) {
    throw new Error("Summary did not meet the non-diagnostic safety requirements.");
  }
  return summary;
}

export interface VisitSummary {
  observations: string[];
  limitations: string[];
  count: number;
  from: string;
  to: string;
}