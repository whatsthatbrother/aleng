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

export function speakEnglish(
  text: string,
  { accent = "US", rate = 1 }: SpeakOptions = {}
): boolean {
  if (!isSpeechSupported() || !text.trim()) {
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = accent === "UK" ? "en-GB" : "en-US";
    utterance.lang = targetLang;
    utterance.rate = rate;

    const voices = synth.getVoices();
    const exact = voices.find(
      (v) => v.lang.toLowerCase() === targetLang.toLowerCase()
    );
    const fallback = voices.find((v) =>
      v.lang.toLowerCase().startsWith("en")
    );
    if (exact ?? fallback) {
      utterance.voice = exact ?? fallback ?? null;
    }

    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
