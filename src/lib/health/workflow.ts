export type HealthLanguage = "te-IN" | "hi-IN" | "en-IN";
export type MealContext = "fasting" | "post-meal";
export type GlucoseUnit = "mg/dL" | "mmol/L";

export interface MeasurementDraft {
  type: "Blood glucose";
  value: number;
  unit?: GlucoseUnit;
  context?: MealContext;
}

export type MeasurementWorkflow =
  | { status: "idle" }
  | { status: "needs-context"; draft: MeasurementDraft }
  | { status: "needs-unit"; draft: MeasurementDraft }
  | { status: "needs-confirmation"; draft: MeasurementDraft };

export type WorkflowResult = {
  workflow: MeasurementWorkflow;
  reply: string;
  confirmed?: MeasurementDraft & { unit: GlucoseUnit; context: MealContext };
  cancelled?: boolean;
};

const languageCopy: Record<
  HealthLanguage,
  {
    contextQuestion: string;
    unitQuestion: string;
    confirm: (draft: MeasurementDraft) => string;
    saved: string;
    cancelled: string;
    askContext: string;
    askUnit: string;
  }
> = {
  "en-IN": {
    contextQuestion: "Was this reading fasting or after a meal?",
    unitQuestion: "What unit is the reading in: mg/dL or mmol/L?",
    confirm: (draft: MeasurementDraft) =>
      `I heard ${draft.value} ${draft.unit}, ${draft.context === "fasting" ? "fasting" : "after a meal"}. Is that correct? Say “yes” to save or “no” to cancel.`,
    saved: "Your blood sugar reading has been saved for this session.",
    cancelled: "That reading was not saved. You can start again whenever you’re ready.",
    askContext: "Please say whether it was fasting or after a meal.",
    askUnit: "Please say mg/dL or mmol/L.",
  },
  "hi-IN": {
    contextQuestion: "यह रीडिंग खाली पेट थी या खाने के बाद?",
    unitQuestion: "रीडिंग की इकाई क्या है: mg/dL या mmol/L?",
    confirm: (draft: MeasurementDraft) =>
      `मैंने ${draft.value} ${draft.unit}, ${draft.context === "fasting" ? "खाली पेट" : "खाने के बाद"} सुना। क्या यह सही है? सेव करने के लिए “हाँ” और रद्द करने के लिए “नहीं” कहें।`,
    saved: "आपकी रक्त शर्करा रीडिंग इस सत्र के लिए सेव हो गई है।",
    cancelled: "रीडिंग सेव नहीं हुई। तैयार होने पर फिर से शुरू करें।",
    askContext: "कृपया बताएं कि रीडिंग खाली पेट थी या खाने के बाद।",
    askUnit: "कृपया mg/dL या mmol/L बताएं।",
  },
  "te-IN": {
    contextQuestion: "ఈ రీడింగ్ ఖాళీ కడుపుతో తీసుకున్నదా లేదా భోజనం తర్వాత తీసుకున్నదా?",
    unitQuestion: "రీడింగ్ యూనిట్ ఏమిటి: mg/dL లేదా mmol/L?",
    confirm: (draft: MeasurementDraft) =>
      `${draft.value} ${draft.unit}, ${draft.context === "fasting" ? "ఖాళీ కడుపుతో" : "భోజనం తర్వాత"} అని విన్నాను. ఇది సరైనదేనా? సేవ్ చేయడానికి “అవును”, రద్దు చేయడానికి “కాదు” అని చెప్పండి.`,
    saved: "మీ రక్తంలో చక్కెర రీడింగ్ ఈ సెషన్‌లో సేవ్ చేయబడింది.",
    cancelled: "ఈ రీడింగ్ సేవ్ కాలేదు. సిద్ధంగా ఉన్నప్పుడు మళ్లీ ప్రారంభించండి.",
    askContext: "రీడింగ్ ఖాళీ కడుపుతో తీసుకున్నారా లేదా భోజనం తర్వాత తీసుకున్నారా చెప్పండి.",
    askUnit: "దయచేసి mg/dL లేదా mmol/L అని చెప్పండి.",
  },
};

export function parseBloodGlucoseRequest(
  text: string,
  language: HealthLanguage,
): MeasurementDraft | null {
  const normalized = normalizeDigits(text).toLocaleLowerCase();
  const hasGlucoseIntent =
    /blood\s*(sugar|glucose)|glucose|sugar/i.test(normalized) ||
    /रक्त.?शर्करा|ब्लड\s*शुगर|शुगर|ग्लूकोज/.test(normalized) ||
    /రక్తంలో\s*చక్కెర|బ్లడ్\s*షుగర్|చక్కెర|గ్లూకోజ్/.test(normalized);

  if (!hasGlucoseIntent) return null;

  const numberMatch = normalized.match(/\d+(?:[.,]\d+)?/);
  if (!numberMatch) return null;

  const value = Number(numberMatch[0].replace(",", "."));
  if (!Number.isFinite(value)) return null;

  const unit = parseUnit(normalized);
  const context = parseContext(normalized, language);
  return {
    type: "Blood glucose",
    value,
    ...(unit ? { unit } : {}),
    ...(context ? { context } : {}),
  };
}

export function beginMeasurement(
  draft: MeasurementDraft,
  language: HealthLanguage,
): WorkflowResult {
  return askForNextDetail(draft, language);
}

export function continueMeasurement(
  workflow: MeasurementWorkflow,
  answer: string,
  language: HealthLanguage,
): WorkflowResult {
  const copy = languageCopy[language];

  if (workflow.status === "idle") {
    return { workflow, reply: "" };
  }

  if (workflow.status === "needs-context") {
    const context = parseContext(answer, language);
    if (!context) {
      return { workflow, reply: copy.askContext };
    }
    return askForNextDetail({ ...workflow.draft, context }, language);
  }

  if (workflow.status === "needs-unit") {
    const unit = parseUnit(normalizeDigits(answer).toLocaleLowerCase());
    if (!unit) {
      return { workflow, reply: copy.askUnit };
    }
    return askForNextDetail({ ...workflow.draft, unit }, language);
  }

  if (isNegative(answer)) {
    return { workflow: { status: "idle" }, reply: copy.cancelled, cancelled: true };
  }

  if (!isAffirmative(answer)) {
    return {
      workflow,
      reply:
        language === "hi-IN"
          ? "सेव करने के लिए “हाँ” या रद्द करने के लिए “नहीं” कहें।"
          : language === "te-IN"
            ? "సేవ్ చేయడానికి “అవును” లేదా రద్దు చేయడానికి “కాదు” అని చెప్పండి."
            : "Please say “yes” to save or “no” to cancel.",
    };
  }

  const draft = workflow.draft;
  if (!draft.unit || !draft.context) {
    return askForNextDetail(draft, language);
  }

  return {
    workflow: { status: "idle" },
    reply: copy.saved,
    confirmed: { ...draft, unit: draft.unit, context: draft.context },
  };
}

function askForNextDetail(draft: MeasurementDraft, language: HealthLanguage): WorkflowResult {
  const copy = languageCopy[language];
  if (!draft.context) {
    return {
      workflow: { status: "needs-context", draft },
      reply: copy.contextQuestion,
    };
  }
  if (!draft.unit) {
    return {
      workflow: { status: "needs-unit", draft },
      reply: copy.unitQuestion,
    };
  }
  return {
    workflow: { status: "needs-confirmation", draft },
    reply: copy.confirm(draft),
  };
}

function parseUnit(text: string): GlucoseUnit | undefined {
  if (/mmol\s*\/?\s*l|millimoles?\s*per\s*lit(?:er|re)/i.test(text)) return "mmol/L";
  if (/mg\s*\/?\s*dl|milligrams?\s*per\s*decilit(?:er|re)/i.test(text)) return "mg/dL";
  return undefined;
}

function parseContext(text: string, language: HealthLanguage): MealContext | undefined {
  if (
    /post.?meal|after\s+(a\s+)?meal|after\s+eating|after\s+food/i.test(text) ||
    /खाने के बाद|भोजन के बाद/.test(text) ||
    /భోజనం తర్వాత|తిన్న తర్వాత/.test(text)
  ) {
    return "post-meal";
  }
  if (
    /fasting|before\s+(a\s+)?meal|before\s+eating|empty\s+stomach/i.test(text) ||
    /खाली पेट|उपवास/.test(text) ||
    /ఖాళీ కడుపు|ఉపవాసం/.test(text)
  ) {
    return "fasting";
  }
  if (language === "te-IN" && /ఉపవాస/.test(text)) return "fasting";
  return undefined;
}

function normalizeDigits(text: string): string {
  return [...text]
    .map((character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code >= 0x0966 && code <= 0x096f) return String(code - 0x0966);
      if (code >= 0x0c66 && code <= 0x0c6f) return String(code - 0x0c66);
      return character;
    })
    .join("");
}

function isAffirmative(answer: string): boolean {
  return /\b(yes|confirm|save|correct|haan)\b|हाँ|हां|అవును|నిర్ధారించు/i.test(answer.trim());
}

function isNegative(answer: string): boolean {
  return /\b(no|cancel|stop|don't|do not)\b|नहीं|नही|రద్దు|కాదు|వద్దు|లేదు/i.test(answer.trim());
}