"use client";

import type { AccentPref } from "@/lib/progress/guest-store";

export interface SpeakOptions {
  accent?: AccentPref;
  rate?: number;
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancel errors
  }
}

function createUtterance(
  text: string,
  { accent = "US", rate = 1 }: SpeakOptions = {}
): SpeechSynthesisUtterance {
  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(text);
  const targetLang = accent === "UK" ? "en-GB" : "en-US";
  utterance.lang = targetLang;
  utterance.rate = rate;

  const voices = synth.getVoices();
  const exact = voices.find(
    (v) => v.lang.toLowerCase() === targetLang.toLowerCase()
  );
  const fallback = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
  if (exact ?? fallback) {
    utterance.voice = exact ?? fallback ?? null;
  }
  return utterance;
}

export function speakEnglish(
  text: string,
  options: SpeakOptions = {}
): boolean {
  if (!isSpeechSupported() || !text.trim()) {
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    synth.speak(createUtterance(text, options));
    return true;
  } catch {
    return false;
  }
}

export function speakEnglishAsync(
  text: string,
  options: SpeakOptions = {}
): Promise<boolean> {
  if (!isSpeechSupported() || !text.trim()) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = createUtterance(text, options);
      let settled = false;
      const done = (ok: boolean) => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };
      utterance.onend = () => done(true);
      utterance.onerror = () => done(false);
      synth.speak(utterance);
      // Fallback safety timeout in case onend is never fired in headless environments
      setTimeout(() => done(true), Math.min(12000, Math.max(1500, text.length * 110)));
    } catch {
      resolve(false);
    }
  });
}
