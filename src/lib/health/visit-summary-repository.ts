import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { mapHealthRecord } from "./repository";

export async function listVisitMeasurements(client: SupabaseClient<Database>, userId: string, from: string, to: string) {
  const { data, error, count } = await client.from("health_records")
    .select("id, measurement_type, value, unit, meal_context, recorded_at", { count: "exact" })
    .eq("user_id", userId)
    .gte("recorded_at", from)
    .lt("recorded_at", to)
    .order("recorded_at", { ascending: true })
    .limit(1000);
  if (error) throw error;
  if (!data?.length) return { status: "empty" as const, records: [] };
  if ((count ?? data.length) > 1000) return { status: "too-many" as const, records: [] };
  return { status: "ready" as const, records: data.map(mapHealthRecord) };
}