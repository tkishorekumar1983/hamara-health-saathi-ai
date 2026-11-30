import { describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { listVisitMeasurements } from "@/lib/health/visit-summary-repository";

function repositoryClient(rows: unknown[], count = rows.length) {
  const requests: URL[] = [];
  const client = createClient<Database>("https://example.test", "public-test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: vi.fn(async (input) => {
      requests.push(new URL(input instanceof Request ? input.url : String(input)));
      return new Response(JSON.stringify(rows), { headers: { "Content-Type": "application/json", "Content-Range": `0-${Math.max(0, rows.length - 1)}/${count}` } });
    }) },
  });
  return { client, requests };
}

describe("visit measurement reads", () => {
  it("scopes the query to the signed-in owner", async () => {
    const { client, requests } = repositoryClient([]);
    await listVisitMeasurements(client, "patient-123", "2026-11-01T00:00:00Z", "2026-12-01T00:00:00Z");
    expect(requests[0]?.searchParams.get("user_id")).toBe("eq.patient-123");
  });
  it("uses an inclusive start and exclusive next-day boundary", async () => {
    const { client, requests } = repositoryClient([]);
    await listVisitMeasurements(client, "patient-123", "2026-11-01T00:00:00Z", "2026-12-01T00:00:00Z");
    expect(requests[0]?.searchParams.getAll("recorded_at")).toEqual(["gte.2026-11-01T00:00:00Z", "lt.2026-12-01T00:00:00Z"]);
  });
  it("rejects more than 1,000 readings rather than generating a partial summary", async () => {
    const { client } = repositoryClient(Array.from({ length: 1000 }, () => ({})), 1001);
    const result = await listVisitMeasurements(client, "patient-123", "2026-11-01T00:00:00Z", "2026-12-01T00:00:00Z");
    expect(result.status).toBe("too-many");
    expect(result.records).toEqual([]);
  });
  it("returns empty without inventing readings", async () => {
    const { client } = repositoryClient([]);
    expect((await listVisitMeasurements(client, "patient-123", "2026-11-01T00:00:00Z", "2026-12-01T00:00:00Z")).status).toBe("empty");
  });
});