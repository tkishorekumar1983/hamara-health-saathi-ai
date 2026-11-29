import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

import type { GlucoseUnit, MealContext } from "./workflow";

export interface HealthRecord {
  id: string;
  type: "Blood glucose";
  value: number;
  unit: GlucoseUnit;
  context: MealContext;
  recordedAt: string;
}

export interface HealthRecordInput {
  type: "Blood glucose";
  value: number;
  unit: GlucoseUnit;
  context: MealContext;
}

export interface HealthRecordList {
  records: HealthRecord[];
  totalCount: number;
}

const RECORD_COLUMNS = "id, measurement_type, value, unit, meal_context, recorded_at";
const RECORDS_PER_PAGE = 100;
type HealthRecordRow = Pick<
  Tables<"health_records">,
  "id" | "measurement_type" | "value" | "unit" | "meal_context" | "recorded_at"
>;

export async function listHealthRecords(): Promise<HealthRecordList> {
  const { data, error, count } = await supabase
    .from("health_records")
    .select(RECORD_COLUMNS, { count: "exact" })
    .order("recorded_at", { ascending: false })
    .range(0, RECORDS_PER_PAGE - 1);

  if (error) throw error;
  return {
    records: (data ?? []).map(mapHealthRecord),
    totalCount: count ?? 0,
  };
}

export async function saveHealthRecord(input: HealthRecordInput): Promise<HealthRecord> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) throw new Error("Sign in before saving a health reading.");

  const { data, error } = await supabase
    .from("health_records")
    .insert({
      user_id: authData.user.id,
      measurement_type: "blood_glucose",
      value: input.value,
      unit: input.unit,
      meal_context: input.context,
    })
    .select(RECORD_COLUMNS)
    .single();

  if (error) throw error;
  return mapHealthRecord(data);
}

export function mapHealthRecord(row: HealthRecordRow): HealthRecord {
  const unit = parseUnit(row.unit);
  const context = parseContext(row.meal_context);

  return {
    id: row.id,
    type: "Blood glucose",
    value: row.value,
    unit,
    context,
    recordedAt: row.recorded_at,
  };
}

function parseUnit(unit: string): GlucoseUnit {
  if (unit === "mg/dL" || unit === "mmol/L") return unit;
  throw new Error("This health reading has an unsupported unit.");
}

function parseContext(context: string): MealContext {
  if (context === "fasting" || context === "post-meal") return context;
  throw new Error("This health reading has an unsupported meal context.");
}