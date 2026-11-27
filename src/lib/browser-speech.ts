import type { HealthLanguage } from "./health/workflow";

interface SpeechHypothesis {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechHypothesis;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorLike {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => BrowserSpeechRecognition;
type WindowWithSpeechRecognition = Window & {
  SpeechRecognition?: RecognitionConstructor;
  webkitSpeechRecognition?: RecognitionConstructor;
};

export interface RecognitionCallbacks {
  onStart: () => void;
  onEnd: () => void;
  onError: (error: string) => void;
  onTranscript: (transcript: string) => void;
  onInterim: (transcript: string) => void;
}

export interface BrowserSpeechAvailability {
  recognition: boolean;
  synthesis: boolean;
}

export function getBrowserSpeechAvailability(language: HealthLanguage): BrowserSpeechAvailability {
  if (typeof window === "undefined") return { recognition: false, synthesis: false };
  const speechWindow = window as WindowWithSpeechRecognition;
  const voicePrefix = language.split("-")[0]?.toLocaleLowerCase();
  const voices = window.speechSynthesis?.getVoices() ?? [];
  return {
    recognition: Boolean(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition),
    synthesis: Boolean(
      voicePrefix &&
        "speechSynthesis" in window &&
        voices.some((voice) => voice.lang.toLocaleLowerCase().startsWith(voicePrefix)),
    ),
  };
}

export function createBrowserRecognition(
  language: HealthLanguage,
  callbacks: RecognitionCallbacks,
): { start: () => void; stop: () => void; abort: () => void } | null {
  if (typeof window === "undefined") return null;
  const speechWindow = window as WindowWithSpeechRecognition;
  const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
  if (!Recognition) return null;

  const recognition = new Recognition();
  recognition.lang = language;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.onstart = callbacks.onStart;
  recognition.onend = callbacks.onEnd;
  recognition.onerror = (event) => callbacks.onError(event.error);
  recognition.onresult = (event) => {
    let finalText = "";
    let interimText = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (!result?.[0]?.transcript) continue;
      if (result.isFinal) finalText += result[0].transcript;
      else interimText += result[0].transcript;
    }
    if (interimText) callbacks.onInterim(interimText.trim());
    if (finalText.trim()) callbacks.onTranscript(finalText.trim());
  };

  return {
    start: () => recognition.start(),
    stop: () => recognition.stop(),
    abort: () => recognition.abort(),
  };
}

export function speakInBrowser(
  text: string,
  language: HealthLanguage,
  callbacks: { onStart: () => void; onEnd: () => void; onError: () => void },
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const prefix = language.split("-")[0]?.toLocaleLowerCase();
  const voice = window.speechSynthesis
    .getVoices()
    .find((candidate) => prefix && candidate.lang.toLocaleLowerCase().startsWith(prefix));
  if (!voice) return false;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;
  utterance.voice = voice;
  utterance.onstart = callbacks.onStart;
  utterance.onend = callbacks.onEnd;
  utterance.onerror = callbacks.onError;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  return true;
}