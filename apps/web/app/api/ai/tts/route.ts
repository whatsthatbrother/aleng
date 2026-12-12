import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { pcm16ToMp3 } from "@/lib/speech/pcm-to-mp3";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const HOURLY_TTS_LIMIT = 60;
const TTS_BUCKET = "tts-audio";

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

function extractInlineAudio(
  payload: unknown
): { base64: string; mimeType: string } | null {
  if (!payload || typeof payload !== "object") return null;
  const candidates = (payload as { candidates?: unknown[] }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;

  for (const cand of candidates) {
    const parts = (
      cand as {
        content?: {
          parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
        };
      }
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

    // Fail closed before any cache check or Gemini API call if service_role is unavailable
    const adminSupabase = createAdminSupabaseClient();
    if (!adminSupabase) {
      return NextResponse.json(
        { error: "Shërbimi i zërit AI nuk është i konfiguruar në server." },
        { status: 503 }
      );
    }

    const fallbackName =
      typeof claimsData?.claims?.email === "string"
        ? claimsData.claims.email.split("@")[0] || "Nxënës"
        : "Nxënës";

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
    const speedKey = isSlow ? "slow" : "normal";
    const cacheKey = `${accent}|${voice}|${speedKey}|${text.toLowerCase()}`;
    const hash = crypto.createHash("sha256").update(cacheKey).digest("hex");
    const folderPath = `${accent}/${voice}`;
    const fileName = `${hash}.mp3`;
    const storagePath = `${folderPath}/${fileName}`;

    const {
      data: { publicUrl },
    } = adminSupabase.storage.from(TTS_BUCKET).getPublicUrl(storagePath);

    // 1. Check persistent Supabase Storage cache without downloading audio bytes
    const { data: existingFiles } = await adminSupabase.storage
      .from(TTS_BUCKET)
      .list(folderPath, { search: fileName, limit: 1 });

    if (existingFiles?.some((entry) => entry.name === fileName)) {
      return NextResponse.json(
        { url: publicUrl, contentType: "audio/mpeg", cache: "HIT" },
        {
          status: 200,
          headers: {
            "Cache-Control": "private, max-age=3600",
            "X-TTS-Cache": "HIT",
          },
        }
      );
    }

    // 2. Enforce persistent hourly quota in DB via service_role RPC
    const { data: quotaData, error: quotaErr } = await adminSupabase.rpc(
      "consume_tts_quota",
      {
        p_user_id: userId,
        p_hourly_limit: HOURLY_TTS_LIMIT,
        p_fallback_name: fallbackName,
      }
    );

    if (quotaErr) {
      console.error("consume_tts_quota RPC failed:", quotaErr);
      return NextResponse.json(
        { error: "Nuk u verifikua kufiri i zërit AI." },
        { status: 503 }
      );
    }

    const quota = quotaData as { allowed?: boolean } | null;
    if (!quota?.allowed) {
      return NextResponse.json(
        { error: "Ke arritur kufirin orar të gjenerimit të zërit AI (60/orë)." },
        { status: 429 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY nuk është konfiguruar." },
        { status: 503 }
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
      let mp3Bytes: Uint8Array;

      if (mimeLower.includes("mpeg") || mimeLower.includes("mp3")) {
        mp3Bytes = new Uint8Array(rawBuf);
      } else {
        const rateMatch = mimeLower.match(/rate=(\d+)/);
        const sampleRate = rateMatch
          ? Number.parseInt(rateMatch[1]!, 10) || 24000
          : 24000;
        const pcmBuf = mimeLower.includes("wav") ? rawBuf.subarray(44) : rawBuf;
        mp3Bytes = pcm16ToMp3(pcmBuf, sampleRate, 64);
      }

      // 3. Persist compressed MP3 to Supabase Storage and return public CDN URL
      const { error: upErr } = await adminSupabase.storage
        .from(TTS_BUCKET)
        .upload(storagePath, mp3Bytes, {
          contentType: "audio/mpeg",
          cacheControl: "31536000",
          upsert: true,
        });

      if (upErr) {
        console.error("TTS storage upload failed:", upErr);
        return NextResponse.json(
          { error: "Nuk u ruajt skedari audio në Storage." },
          { status: 503 }
        );
      }

      return NextResponse.json(
        { url: publicUrl, contentType: "audio/mpeg", cache: "MISS" },
        {
          status: 200,
          headers: {
            "Cache-Control": "private, max-age=3600",
            "X-TTS-Cache": "MISS",
          },
        }
      );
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
