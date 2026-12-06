import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const HOURLY_TTS_LIMIT = 60;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 60;

const ttsRequestSchema = z.object({
  text: z.string().trim().min(1).max(1200),
  accent: z.enum(["US", "UK"]).default("US"),
  voice: z.enum(["female", "male"]).default("female"),
  rate: z.number().min(0.6).max(1.3).optional(),
});

const VOICE_MAP: Record<string, string> = {
  "US:female": "Kore",
  "US:male": "Puck",
  "UK:female": "Aoede",
  "UK:male": "Charon",
};

interface CachedAudioEntry {
  bytes: Uint8Array;
  contentType: string;
}

const audioCache = new Map<string, CachedAudioEntry>();
const userWindowTimestamps = new Map<string, number[]>();

function checkUserRateLimit(userId: string): boolean {
  const now = Date.now();
  const prev = userWindowTimestamps.get(userId) ?? [];
  const active = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= HOURLY_TTS_LIMIT) {
    userWindowTimestamps.set(userId, active);
    return false;
  }
  active.push(now);
  userWindowTimestamps.set(userId, active);
  return true;
}

function setCachedAudio(key: string, entry: CachedAudioEntry): void {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  } else if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey !== undefined) {
      audioCache.delete(oldestKey);
    }
  }
  audioCache.set(key, entry);
}

function pcmToWav(pcmBuffer: Buffer, sampleRate = 24000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;

  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function extractInlineAudio(
  payload: unknown
): { base64: string; mimeType: string } | null {
  if (!payload || typeof payload !== "object") return null;
  const candidates = (payload as { candidates?: unknown[] }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;

  for (const cand of candidates) {
    const parts = (
      cand as { content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }
    )?.content?.parts;
    if (!Array.isArray(parts)) continue;
    for (const part of parts) {
      const data = part?.inlineData?.data;
      if (typeof data === "string" && data.length > 0) {
        return {
          base64: data,
          mimeType: part.inlineData?.mimeType ?? "audio/L16;codec=pcm;rate=24000",
        };
      }
    }
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Autentikimi nuk është konfiguruar." },
        { status: 503 }
      );
    }

    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = claimsData?.claims?.sub;
    if (!userId) {
      return NextResponse.json(
        { error: "Duhet të jesh i kyçur për zërin AI." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = ttsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Parametra të pavlefshëm për audio." },
        { status: 400 }
      );
    }

    const { text, accent, voice, rate } = parsed.data;
    const isSlow = typeof rate === "number" && rate <= 0.8;
    const cacheKey = `${accent}|${voice}|${isSlow ? "slow" : "normal"}|${text.toLowerCase()}`;

    const cached = audioCache.get(cacheKey);
    if (cached) {
      return new NextResponse(new Uint8Array(cached.bytes), {
        status: 200,
        headers: {
          "Content-Type": cached.contentType,
          "Cache-Control": "private, max-age=86400",
        },
      });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY nuk është konfiguruar." },
        { status: 503 }
      );
    }

    if (!checkUserRateLimit(userId)) {
      return NextResponse.json(
        { error: "Ke arritur kufirin e përkohshëm të gjenerimit të zërit AI." },
        { status: 429 }
      );
    }

    const voiceName = VOICE_MAP[`${accent}:${voice}`] ?? "Kore";
    const accentLabel = accent === "UK" ? "British" : "American";
    const speedPhrase = isSlow ? "slowly and clearly " : "";
    const promptText = `Say ${speedPhrase}in a clear, natural ${accentLabel} English voice: ${text}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: promptText }],
              },
            ],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
          }),
        }
      );

      if (res.status === 429) {
        return NextResponse.json(
          { error: "Kuota e përkohshme e Gemini TTS u tejkalua." },
          { status: 429 }
        );
      }

      if (!res.ok) {
        return NextResponse.json(
          { error: "Gemini TTS nuk u përgjigj tani." },
          { status: 503 }
        );
      }

      const json = (await res.json()) as unknown;
      const inline = extractInlineAudio(json);
      if (!inline) {
        return NextResponse.json(
          { error: "Përgjigje bosh nga Gemini TTS." },
          { status: 503 }
        );
      }

      const rawBuf = Buffer.from(inline.base64, "base64");
      const mimeLower = inline.mimeType.toLowerCase();
      let finalBuf: Buffer;
      let contentType: string;

      if (mimeLower.includes("wav") || mimeLower.includes("mpeg") || mimeLower.includes("mp3")) {
        finalBuf = rawBuf;
        contentType = mimeLower.split(";")[0] || "audio/wav";
      } else {
        const rateMatch = mimeLower.match(/rate=(\d+)/);
        const sampleRate = rateMatch ? Number.parseInt(rateMatch[1]!, 10) || 24000 : 24000;
        finalBuf = pcmToWav(rawBuf, sampleRate);
        contentType = "audio/wav";
      }

      const finalBytes = new Uint8Array(finalBuf);
      setCachedAudio(cacheKey, { bytes: finalBytes, contentType });

      return new NextResponse(finalBytes, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "private, max-age=86400",
        },
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    console.error("TTS route error:", err);
    return NextResponse.json(
      { error: "Gabim i brendshëm në gjenerimin e zërit." },
      { status: 500 }
    );
  }
}
