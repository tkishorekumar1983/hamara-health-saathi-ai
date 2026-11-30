import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { summaryRangeSchema, summarizeMeasurementGroups, validateVisitSummary, VISIT_SUMMARY_INSTRUCTIONS, type VisitSummary } from "./visit-summary";
import { listVisitMeasurements } from "./visit-summary-repository";

type SummaryResult = { summary: VisitSummary; error?: never } | { error: string; summary?: never };

export const generateVisitSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => summaryRangeSchema.parse(input))
  .handler(async ({ data, context }): Promise<SummaryResult> => {
    try {
      const result = await listVisitMeasurements(context.supabase, context.userId, data.from, data.to);
      if (result.status === "empty") return { error: "No saved measurements in this date range. Choose different dates." };
      if (result.status === "too-many") return { error: "This range contains more than 1,000 readings. Choose a shorter range; no partial summary was generated." };
      const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
      try {
        const response = await generateResponse({
          model: "openai/gpt-6-astra",
          instructions: VISIT_SUMMARY_INSTRUCTIONS,
          input: JSON.stringify({ from: data.from, toExclusive: data.to, groups: summarizeMeasurementGroups(result.records) }),
          reasoning: { effort: "low" },
          text: { format: {
            type: "json_schema", name: "visit_summary", strict: true,
            schema: { type: "object", additionalProperties: false,
              properties: { observations: { type: "array", items: { type: "string" } }, limitations: { type: "array", items: { type: "string" } } },
              required: ["observations", "limitations"],
            },
          } },
        });
        if (response.status !== "completed") return { error: "The summary was not completed. Your readings are unchanged." };
        const text = response.output.flatMap((item) => item.type === "message" ? item.content.flatMap((part) => part.type === "output_text" ? [part.text] : []) : []).join("");
        if (!text) return { error: "The model could not provide a summary. Your readings are unchanged." };
        const summary = validateVisitSummary(JSON.parse(text));
        return { summary: { ...summary, count: result.records.length, ...data } };
      } catch (error) {
        if (error instanceof GatewayError) {
          console.error("Visit summary gateway failure", { code: error.code, ids: error.ids });
          if (error.httpStatus === 402) return { error: "AI credits are unavailable. The project owner can add credits before you try again." };
          if (error.httpStatus === 403) return { error: "The summary model is not available under the project's AI access settings." };
          if (error.httpStatus === 429) return { error: "The summary service is busy. Please wait before trying again." };
        }
        return { error: "A safe summary could not be completed. Your readings are unchanged. Please try again later." };
      }
    } catch {
      return { error: "Your saved readings could not be loaded. Please try again later." };
    }
  });