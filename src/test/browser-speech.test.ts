import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createBrowserRecognition,
  getBrowserSpeechAvailability,
} from "@/lib/browser-speech";

interface TestSpeechResult {
  isFinal: boolean;
  0: { transcript: string };
}

interface TestSpeechEvent {
  resultIndex: number;
  results: TestSpeechResult[];
}

class FakeSpeechRecognition {
  static latest: FakeSpeechRecognition | null = null;

  lang = "";
  continuous = true;
  interimResults = false;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onresult: ((event: TestSpeechEvent) => void) | null = null;
  started = false;
  stopped = false;

  constructor() {
    FakeSpeechRecognition.latest = this;
  }

  start() {
    this.started = true;
    this.onstart?.();
  }

  stop() {
    this.stopped = true;
    this.onend?.();
  }

  abort() {
    this.stopped = true;
    this.onend?.();
  }
}

const previousSpeechRecognition = Object.getOwnPropertyDescriptor(window, "SpeechRecognition");

afterEach(() => {
  if (previousSpeechRecognition) {
    Object.defineProperty(window, "SpeechRecognition", previousSpeechRecognition);
  } else {
    Reflect.deleteProperty(window, "SpeechRecognition");
  }
  FakeSpeechRecognition.latest = null;
});

describe("browser speech recognition adapter", () => {
  it.each(["te-IN", "hi-IN", "en-IN"] as const)("sets the selected locale %s on the browser recognizer", (language) => {
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: FakeSpeechRecognition,
    });
    const callbacks = {
      onStart: vi.fn(),
      onEnd: vi.fn(),
      onError: vi.fn(),
      onTranscript: vi.fn(),
      onInterim: vi.fn(),
    };

    const session = createBrowserRecognition(language, callbacks);
    expect(session).not.toBeNull();
    if (!session) throw new Error("Expected a browser recognizer");
    expect(FakeSpeechRecognition.latest?.lang).toBe(language);
    expect(FakeSpeechRecognition.latest?.continuous).toBe(false);
    expect(getBrowserSpeechAvailability(language).recognition).toBe(true);
  });

  it("forwards listening state and separates interim text from final transcripts", () => {
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: FakeSpeechRecognition,
    });
    const callbacks = {
      onStart: vi.fn(),
      onEnd: vi.fn(),
      onError: vi.fn(),
      onTranscript: vi.fn(),
      onInterim: vi.fn(),
    };

    const session = createBrowserRecognition("en-IN", callbacks);
    if (!session) throw new Error("Expected a browser recognizer");
    session.start();
    expect(callbacks.onStart).toHaveBeenCalledOnce();
    expect(FakeSpeechRecognition.latest?.started).toBe(true);

    FakeSpeechRecognition.latest?.onresult?.({
      resultIndex: 0,
      results: [
        { isFinal: false, 0: { transcript: "My blood sugar" } },
        { isFinal: true, 0: { transcript: "is 180" } },
      ],
    });
    expect(callbacks.onInterim).toHaveBeenCalledWith("My blood sugar");
    expect(callbacks.onTranscript).toHaveBeenCalledWith("is 180");

    session.stop();
    expect(callbacks.onEnd).toHaveBeenCalledOnce();
    expect(FakeSpeechRecognition.latest?.stopped).toBe(true);
  });

  it("reports unavailable recognition when the browser exposes no recognizer", () => {
    Reflect.deleteProperty(window, "SpeechRecognition");
    Reflect.deleteProperty(window, "webkitSpeechRecognition");
    expect(createBrowserRecognition("te-IN", {
      onStart: vi.fn(),
      onEnd: vi.fn(),
      onError: vi.fn(),
      onTranscript: vi.fn(),
      onInterim: vi.fn(),
    })).toBeNull();
  });
});