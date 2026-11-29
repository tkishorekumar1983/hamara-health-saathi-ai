import { describe, expect, it } from "vitest";

import {
  beginMeasurement,
  continueMeasurement,
  parseBloodGlucoseRequest,
} from "@/lib/health/workflow";

describe("blood glucose confirmation workflow", () => {
  it("asks for meal context and unit before a reading can be confirmed", () => {
    const draft = parseBloodGlucoseRequest("My blood sugar is 180. Please record it.", "en-IN");
    expect(draft?.value).toBe(180);
    if (!draft) throw new Error("Expected blood glucose details to be recognized");

    const contextStep = beginMeasurement(draft, "en-IN");
    expect(contextStep.workflow.status).toBe("needs-context");
    expect(contextStep.confirmed).toBeUndefined();

    const unitStep = continueMeasurement(contextStep.workflow, "post-meal", "en-IN");
    expect(unitStep.workflow.status).toBe("needs-unit");
    expect(unitStep.confirmed).toBeUndefined();

    const confirmationStep = continueMeasurement(unitStep.workflow, "mg/dL", "en-IN");
    expect(confirmationStep.workflow.status).toBe("needs-confirmation");
    expect(confirmationStep.confirmed).toBeUndefined();

    const confirmed = continueMeasurement(confirmationStep.workflow, "yes", "en-IN");
    expect(confirmed.confirmed).toMatchObject({
      type: "Blood glucose",
      value: 180,
      unit: "mg/dL",
      context: "post-meal",
    });
  });

  it("does not produce a save confirmation when the user declines", () => {
    const draft = parseBloodGlucoseRequest("Blood sugar 180 mg/dL, fasting", "en-IN");
    expect(draft).not.toBeNull();
    if (!draft) return;

    const confirmationStep = beginMeasurement(draft, "en-IN");
    expect(confirmationStep.workflow.status).toBe("needs-confirmation");
    const declined = continueMeasurement(confirmationStep.workflow, "no", "en-IN");

    expect(declined.cancelled).toBe(true);
    expect(declined.confirmed).toBeUndefined();
  });

  it("recognizes Hindi and Telugu glucose readings without assuming missing details", () => {
    const hindiDraft = parseBloodGlucoseRequest("ब्लड शुगर १८० है", "hi-IN");
    expect(hindiDraft?.value).toBe(180);
    if (!hindiDraft) throw new Error("Expected the Hindi glucose reading to be recognized");

    const hindiContext = beginMeasurement(hindiDraft, "hi-IN");
    expect(hindiContext.workflow.status).toBe("needs-context");
    expect(hindiContext.reply).toContain("खाली पेट");

    const teluguDraft = parseBloodGlucoseRequest("రక్తంలో చక్కెర ౧౮౦", "te-IN");
    expect(teluguDraft?.value).toBe(180);
    expect(teluguDraft?.context).toBeUndefined();
    expect(teluguDraft?.unit).toBeUndefined();
  });

  it("does not accept an unrelated reading or invent a number", () => {
    expect(parseBloodGlucoseRequest("My temperature is 98", "en-IN")).toBeNull();
    expect(parseBloodGlucoseRequest("My blood sugar is high", "en-IN")).toBeNull();
  });
});