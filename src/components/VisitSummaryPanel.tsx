import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { addDays, format, startOfDay, subDays } from "date-fns";
import { CalendarDays, Check, Copy, FileText, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { generateVisitSummary } from "@/lib/health/visit-summary.functions";
import type { VisitSummary } from "@/lib/health/visit-summary";

export function VisitSummaryPanel({ signedIn }: { signedIn: boolean }) {
  const [from, setFrom] = useState<Date>(() => subDays(startOfDay(new Date()), 29));
  const [to, setTo] = useState<Date>(() => startOfDay(new Date()));
  const [consented, setConsented] = useState(false);
  const [working, setWorking] = useState(false);
  const [summary, setSummary] = useState<VisitSummary | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const version = useRef(0);
  const generate = useServerFn(generateVisitSummary);

  function changeDate(kind: "from" | "to", date: Date | undefined) {
    if (!date) return;
    if (kind === "from") setFrom(date); else setTo(date);
    version.current += 1;
    setSummary(null);
    setError("");
    setCopied(false);
  }

  async function createSummary() {
    if (!signedIn || !consented || from > to || working) return;
    const current = ++version.current;
    setWorking(true);
    setSummary(null);
    setError("");
    setCopied(false);
    try {
      const result = await generate({ data: {
        from: startOfDay(from).toISOString(),
        to: startOfDay(addDays(to, 1)).toISOString(),
      } });
      if (current !== version.current) return;
      if (result.error) setError(result.error);
      else if (result.summary) setSummary(result.summary);
    } catch {
      if (current === version.current) setError("The summary could not be created. Check your sign-in and try again later.");
    } finally {
      setWorking(false);
    }
  }

  async function copySummary() {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText([
        "HealthSaathi — Clinician visit summary",
        `${format(from, "d MMM yyyy")} – ${format(to, "d MMM yyyy")} · ${summary.count} saved readings`,
        "AI-generated observations; not a diagnosis. Review with your clinician.",
        ...summary.observations.map((text) => `• ${text}`),
        "Limitations", ...summary.limitations.map((text) => `• ${text}`),
      ].join("\n"));
      setCopied(true);
    } catch { setError("Copy is unavailable in this browser. You can select the summary text instead."); }
  }

  return (
    <section aria-labelledby="visit-summary-title" className="border-t border-border pt-6">
      <h3 id="visit-summary-title" className="flex items-center gap-2 text-base font-semibold">
        <FileText aria-hidden="true" className="size-4 text-teal" /> Clinician visit summary
      </h3>
      {!signedIn ? <p className="mt-3 text-sm text-muted-foreground">Sign in above to summarize your saved readings.</p> : (
        <div className="mt-4 space-y-4">
          <div className="grid min-w-0 grid-cols-2 gap-2">
            {(["from", "to"] as const).map((kind) => (
              <div key={kind} className="min-w-0">
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">{kind === "from" ? "Start date" : "End date"}</p>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" aria-label={kind === "from" ? "Start date" : "End date"} disabled={working} className="h-auto min-h-10 w-full justify-start whitespace-normal px-2 text-left text-xs">
                      <CalendarDays aria-hidden="true" className="size-3.5 shrink-0" />
                      {format(kind === "from" ? from : to, "d MMM yyyy")}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-auto p-0">
                    <Calendar mode="single" selected={kind === "from" ? from : to} defaultMonth={kind === "from" ? from : to} onSelect={(date) => changeDate(kind, date)} className="pointer-events-auto" />
                  </PopoverContent>
                </Popover>
              </div>
            ))}
          </div>
          {from > to ? <p role="alert" className="text-sm text-destructive">End date must be on or after start date.</p> : null}
          <div className="flex items-start gap-2">
            <Checkbox id="summary-consent" checked={consented} disabled={working} onCheckedChange={(checked) => { setConsented(checked === true); setSummary(null); }} className="mt-0.5" />
            <label htmlFor="summary-consent" className="text-xs leading-5 text-muted-foreground">I agree to send de-identified reading statistics to AI for this summary. The summary is not saved to my account.</label>
          </div>
          <Button className="w-full" disabled={working || !consented || from > to} onClick={() => void createSummary()}>
            {working ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" /> : <FileText aria-hidden="true" className="size-4" />}
            {working ? "Summarizing…" : "Create visit summary"}
          </Button>
          {working ? <p role="status" className="text-xs text-muted-foreground">Reviewing your saved readings…</p> : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {summary ? (
            <div aria-label="Generated visit summary" className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">{summary.count} readings · {format(from, "d MMM")} – {format(to, "d MMM yyyy")}</p>
                <Button variant="ghost" size="icon" onClick={() => void copySummary()} aria-label={copied ? "Summary copied" : "Copy summary"} title={copied ? "Copied" : "Copy summary"}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}</Button>
              </div>
              <p className="text-xs font-medium text-teal">AI-generated · Not a diagnosis · Review with your clinician</p>
              <ul className="list-disc space-y-2 pl-4 text-sm leading-6">{summary.observations.map((text, index) => <li key={index}>{text}</li>)}</ul>
              <h4 className="text-sm font-semibold">Limitations</h4>
              <ul className="list-disc space-y-2 pl-4 text-xs leading-5 text-muted-foreground">{summary.limitations.map((text, index) => <li key={index}>{text}</li>)}</ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}