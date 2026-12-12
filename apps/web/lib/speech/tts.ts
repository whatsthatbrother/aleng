"use client";

import { useSyncExternalStore } from "react";
import { getBasePath } from "@/lib/base-path";
import type { AccentPref } from "@/lib/progress/guest-store";

export type VoicePersona = "female" | "male";

export interface SpeakOptions {
  accent?: AccentPref;
  rate?: number;
  voice?: VoicePersona;
}

const AI_VOICE_KEY = "aleng_ai_voice_v1";
const AI_VOICE_EVENT = "aleng:ai-voice-changed";
const CACHE_NAME = "aleng-tts-v1";
const MAX_BLOB_CACHE = 100;

const blobUrlCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string | null>>();

let aiCooldownUntil = 0;
let activePlaybackId = 0;
let activeAudio: HTMLAudioElement | null = null;
let activeFetchAbort: AbortController | null = null;
let activeResolve: ((ok: boolean) => void) | null = null;

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function isAiVoiceEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(AI_VOICE_KEY) !== "false";
  } catch {
    return true;
  }
}

export function setAiVoiceEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AI_VOICE_KEY, enabled ? "true" : "false");
    if (enabled) {
      aiCooldownUntil = 0;
    } else {
      stopSpeaking();
    }
    window.dispatchEvent(new Event(AI_VOICE_EVENT));
  } catch {
    // ignore storage errors
  }
}

function subscribeAiVoice(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === AI_VOICE_KEY) callback();
  };
  window.addEventListener(AI_VOICE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(AI_VOICE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function useAiVoiceEnabled(): boolean {
  return useSyncExternalStore(
    subscribeAiVoice,
    isAiVoiceEnabled,
    () => true
  );
}

function resolvePendingPlayback(ok: boolean): void {
  if (activeResolve) {
    const fn = activeResolve;
    activeResolve = null;
    fn(ok);
  }
}

export function stopSpeaking(): void {
  activePlaybackId += 1;

  if (activeFetchAbort) {
    try {
      activeFetchAbort.abort();
    } catch {
      // ignore abort errors
    }
    activeFetchAbort = null;
  }

  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore audio stop errors
    }
    activeAudio = null;
  }

  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore speech cancel errors
    }
  }

  resolvePendingPlayback(false);
}

function makeCacheKey(text: string, options: SpeakOptions): string {
  const accent = options.accent ?? "US";
  const voice = options.voice ?? "female";
  const slow = typeof options.rate === "number" && options.rate <= 0.8 ? "slow" : "normal";
  return `${accent}|${voice}|${slow}|${text.trim().toLowerCase()}`;
}

function setBlobCache(key: string, url: string): void {
  if (blobUrlCache.has(key)) {
    blobUrlCache.delete(key);
  } else if (blobUrlCache.size >= MAX_BLOB_CACHE) {
    const oldest = blobUrlCache.keys().next().value;
    if (oldest !== undefined) {
      const oldUrl = blobUrlCache.get(oldest);
      blobUrlCache.delete(oldest);
      if (oldUrl && oldUrl.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(oldUrl);
        } catch {
          // ignore revoke errors
        }
      }
    }
  }
  blobUrlCache.set(key, url);
}

async function fetchAiAudioUrl(
  text: string,
  options: SpeakOptions,
  signal?: AbortSignal
): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 1150) return null;
  if (!isAiVoiceEnabled() || Date.now() < aiCooldownUntil) return null;

  const key = makeCacheKey(trimmed, options);
  const memUrl = blobUrlCache.get(key);
  if (memUrl) return memUrl;

  const cacheReqUrl = `https://aleng.tts.local/${encodeURIComponent(key)}`;
  if ("caches" in window) {
    try {
      const cache = await window.caches.open(CACHE_NAME);
      const cachedResp = await cache.match(cacheReqUrl);
      if (cachedResp) {
        const blob = await cachedResp.blob();
        const url = URL.createObjectURL(blob);
        setBlobCache(key, url);
        return url;
      }
    } catch {
      // Cache API may be unavailable in private windows
    }
  }

  if (!signal && inFlightRequests.has(key)) {
    return inFlightRequests.get(key)!;
  }

  const runFetch = async (): Promise<string | null> => {
    try {
      const basePath = getBasePath();
      const res = await fetch(`${basePath}/api/ai/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          text: trimmed,
          accent: options.accent ?? "US",
          voice: options.voice ?? "female",
          rate: options.rate,
        }),
      });

      if (res.status === 401) {
        aiCooldownUntil = Date.now() + 15_000;
        return null;
      }
      if (res.status === 429 || res.status === 503) {
        aiCooldownUntil = Date.now() + 60_000;
        return null;
      }
      if (!res.ok) return null;

      const contentType = res.headers.get("content-type")?.toLowerCase() ?? "";
      if (contentType.includes("application/json")) {
        const data = (await res.json().catch(() => null)) as { url?: unknown } | null;
        if (typeof data?.url === "string" && data.url.startsWith("http")) {
          setBlobCache(key, data.url);
          return data.url;
        }
        return null;
      }

      const blob = await res.blob();
      if (blob.size === 0) return null;

      if ("caches" in window) {
        try {
          const cache = await window.caches.open(CACHE_NAME);
          await cache.put(
            cacheReqUrl,
            new Response(blob.slice(), {
              headers: { "Content-Type": blob.type || "audio/mpeg" },
            })
          );
        } catch {
          // ignore cache write errors
        }
      }

      const url = URL.createObjectURL(blob);
      setBlobCache(key, url);
      return url;
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(key);
    }
  };

  const promise = runFetch();
  if (!signal) {
    inFlightRequests.set(key, promise);
  }
  return promise;
}

function selectBestEnglishVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: string
): SpeechSynthesisVoice | null {
  const lowerTarget = targetLang.toLowerCase();
  const priorityTerms = [
    "natural",
    "google",
    "neural",
    "samantha",
    "daniel",
    "aria",
    "jenny",
    "guy",
  ];

  const exactLang = voices.filter(
    (v) => v.lang.toLowerCase() === lowerTarget
  );
  for (const term of priorityTerms) {
    const match = exactLang.find((v) => v.name.toLowerCase().includes(term));
    if (match) return match;
  }
  if (exactLang[0]) return exactLang[0];

  const anyEnglish = voices.filter((v) =>
    v.lang.toLowerCase().startsWith("en")
  );
  for (const term of priorityTerms) {
    const match = anyEnglish.find((v) => v.name.toLowerCase().includes(term));
    if (match) return match;
  }
  return anyEnglish[0] ?? null;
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

  const bestVoice = selectBestEnglishVoice(synth.getVoices(), targetLang);
  if (bestVoice) {
    utterance.voice = bestVoice;
  }
  return utterance;
}

function speakBrowserAsync(
  text: string,
  options: SpeakOptions,
  playbackId: number
): Promise<boolean> {
  if (!isSpeechSupported() || !text.trim()) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    if (playbackId !== activePlaybackId) {
      resolve(false);
      return;
    }
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = createUtterance(text, options);
      let settled = false;
      const done = (ok: boolean) => {
        if (!settled) {
          settled = true;
          if (activeResolve === done) {
            activeResolve = null;
          }
          resolve(ok);
        }
      };
      activeResolve = done;
      utterance.onend = () => done(true);
      utterance.onerror = () => done(false);
      synth.speak(utterance);
      setTimeout(
        () => done(true),
        Math.min(12000, Math.max(1500, text.length * 110))
      );
    } catch {
      resolve(false);
    }
  });
}

function playAudioUrlAsync(
  url: string,
  rate: number,
  playbackId: number
): Promise<boolean> {
  return new Promise((resolve) => {
    if (playbackId !== activePlaybackId || typeof Audio === "undefined") {
      resolve(false);
      return;
    }

    const audio = new Audio(url);
    activeAudio = audio;
    const isSlowRequested = rate <= 0.8;
    // Gemini TTS already slows slightly when slow prompt is used; apply gentle playbackRate adjust
    audio.playbackRate = isSlowRequested
      ? 0.92
      : Math.min(1.25, Math.max(0.7, rate));

    let settled = false;
    const finish = (ok: boolean) => {
      if (!settled) {
        settled = true;
        if (activeAudio === audio) {
          activeAudio = null;
        }
        if (activeResolve === finish) {
          activeResolve = null;
        }
        resolve(ok);
      }
    };

    activeResolve = finish;
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => finish(false));
    }
  });
}

export function prefetchEnglishAudio(
  text: string,
  options: SpeakOptions = {}
): void {
  if (typeof window === "undefined") return;
  void fetchAiAudioUrl(text, options);
}

export function speakEnglish(
  text: string,
  options: SpeakOptions = {}
): boolean {
  if (typeof window === "undefined" || !text.trim()) {
    return false;
  }
  void speakEnglishAsync(text, options);
  return true;
}

export async function speakEnglishAsync(
  text: string,
  options: SpeakOptions = {}
): Promise<boolean> {
  if (typeof window === "undefined" || !text.trim()) {
    return false;
  }

  stopSpeaking();
  const playbackId = activePlaybackId;
  const rate = options.rate ?? 1;

  if (isAiVoiceEnabled() && Date.now() >= aiCooldownUntil) {
    const controller = new AbortController();
    activeFetchAbort = controller;
    const audioUrl = await fetchAiAudioUrl(text, options, controller.signal);
    if (activeFetchAbort === controller) {
      activeFetchAbort = null;
    }

    if (playbackId !== activePlaybackId) {
      return false;
    }

    if (audioUrl) {
      const played = await playAudioUrlAsync(audioUrl, rate, playbackId);
      if (played) return true;
      if (playbackId !== activePlaybackId) return false;
    }
  }

  return speakBrowserAsync(text, options, playbackId);
}
