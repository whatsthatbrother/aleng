"use client";

import type { AccentPref } from "@/lib/progress/guest-store";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as WindowWithSpeechRecognition;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function listenOnceEnglish(
  accent: AccentPref,
  timeoutMs = 7000
): Promise<{ transcript: string; confidence: number } | { error: string }> {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    return Promise.resolve({
      error: "Shfletuesi nuk mbështet njohjen e zërit (mikrofonin).",
    });
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (
      res: { transcript: string; confidence: number } | { error: string }
    ) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(res);
      }
    };

    const recognition = new Ctor();
    recognition.lang = accent === "UK" ? "en-GB" : "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    const timer = setTimeout(() => {
      try {
        recognition.abort();
      } catch {
        // ignore abort error
      }
      finish({ error: "Nuk u dëgjua zë brenda kohës. Provo sërish." });
    }, timeoutMs);

    recognition.onresult = (event) => {
      const first = event.results[0]?.[0];
      if (first && first.transcript.trim()) {
        finish({
          transcript: first.transcript.trim(),
          confidence: first.confidence ?? 0.85,
        });
      } else {
        finish({ error: "Nuk u kap fjala qartë. Provo sërish." });
      }
    };

    recognition.onerror = (event) => {
      const msg =
        event.error === "not-allowed"
          ? "Leja e mikrofonit u refuzua në shfletues."
          : event.error === "no-speech"
            ? "Nuk u dëgjua asnjë fjalë."
            : "Mikrofoni nuk punoi në këtë moment.";
      finish({ error: msg });
    };

    recognition.onend = () => {
      finish({ error: "Dëgjimi përfundoi pa rezultat." });
    };

    try {
      recognition.start();
    } catch {
      finish({ error: "Nuk u arrit të niset mikrofoni." });
    }
  });
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Deterministic word + character similarity score (0..1) for pronunciation feedback.
 */
export function scorePronunciationMatch(
  target: string,
  spoken: string
): number {
  const targetWords = normalizeWords(target);
  const spokenWords = normalizeWords(spoken);

  if (targetWords.length === 0 || spokenWords.length === 0) {
    return 0;
  }

  const spokenSet = new Set(spokenWords);
  let matchedWords = 0;
  for (const w of targetWords) {
    if (spokenSet.has(w)) {
      matchedWords += 1;
    }
  }
  const wordScore = matchedWords / targetWords.length;

  const targetJoined = targetWords.join("");
  const spokenJoined = spokenWords.join("");
  if (targetJoined === spokenJoined) {
    return 1;
  }

  const maxLen = Math.max(targetJoined.length, spokenJoined.length);
  let prefixMatches = 0;
  const minLen = Math.min(targetJoined.length, spokenJoined.length);
  for (let i = 0; i < minLen; i++) {
    if (targetJoined[i] === spokenJoined[i]) {
      prefixMatches += 1;
    }
  }
  const charScore = maxLen > 0 ? prefixMatches / maxLen : 0;

  return Math.min(1, Number((wordScore * 0.7 + charScore * 0.3).toFixed(2)));
}
