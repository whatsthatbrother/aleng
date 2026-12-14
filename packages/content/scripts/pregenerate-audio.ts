import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Mp3Encoder } from "@breezystack/lamejs";
import { createClient } from "@supabase/supabase-js";
import {
  getAllDialogues,
  getAllReadings,
  getDictations,
  getFinalExam,
  getUnitsForLevel,
  type CefrLevel,
} from "../src/index";

const LEVELS: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
const TTS_BUCKET = "tts-audio";
const CHUNK_SAMPLES = 1152;

function parseArgs() {
  const args = process.argv.slice(2);
  let level = "A1";
  let accent: "US" | "UK" = "US";
  let voice: "female" | "male" = "female";
  let dryRun = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--level" && args[i + 1]) {
      level = args[i + 1]!.toUpperCase();
      i++;
    } else if (args[i] === "--accent" && (args[i + 1] === "US" || args[i + 1] === "UK")) {
      accent = args[i + 1] as "US" | "UK";
      i++;
    } else if (args[i] === "--voice" && (args[i + 1] === "female" || args[i + 1] === "male")) {
      voice = args[i + 1] as "female" | "male";
      i++;
    } else if (args[i] === "--dry-run") {
      dryRun = true;
    }
  }
  return { level, accent, voice, dryRun };
}

function collectTextsForLevel(level: CefrLevel): string[] {
  const texts = new Set<string>();
  const units = getUnitsForLevel(level);
  for (const { lessons } of units) {
    for (const lesson of lessons) {
      for (const v of lesson.vocabItems ?? []) {
        if (v.lemma?.trim()) texts.add(v.lemma.trim());
        for (const s of v.senses ?? []) {
          if (s.exampleEn?.trim()) texts.add(s.exampleEn.trim());
        }
      }
      for (const p of lesson.phrases ?? []) {
        if (p.textEn?.trim()) texts.add(p.textEn.trim());
        if (p.exampleEn?.trim()) texts.add(p.exampleEn.trim());
      }
      for (const ex of lesson.exercises) {
        if ("audioTextEn" in ex && typeof ex.audioTextEn === "string" && ex.audioTextEn.trim()) {
          texts.add(ex.audioTextEn.trim());
        }
      }
    }
  }

  for (const dlg of getAllDialogues()) {
    if (dlg.cefr !== level) continue;
    for (const line of dlg.transcript) {
      if (line.textEn?.trim()) texts.add(line.textEn.trim());
    }
  }

  for (const rdg of getAllReadings()) {
    if (rdg.cefr !== level) continue;
    for (const p of rdg.paragraphs) {
      if (p.textEn?.trim()) texts.add(p.textEn.trim());
    }
  }

  for (const dict of getDictations()) {
    if (dict.cefr !== level) continue;
    if (dict.sentenceEn?.trim()) texts.add(dict.sentenceEn.trim());
  }

  const exam = getFinalExam(level);
  if (exam) {
    for (const q of exam.questions) {
      if (q.audioTextEn?.trim()) texts.add(q.audioTextEn.trim());
    }
  }

  return Array.from(texts);
}

function pcm16ToMp3(pcmBuffer: Buffer, sampleRate = 24000, kbps = 64): Uint8Array {
  const sampleCount = Math.floor(pcmBuffer.length / 2);
  const samples = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = pcmBuffer.readInt16LE(i * 2);
  }

  const encoder = new Mp3Encoder(1, sampleRate, kbps);
  const chunks: Uint8Array[] = [];
  let totalLength = 0;

  for (let offset = 0; offset < sampleCount; offset += CHUNK_SAMPLES) {
    const slice = samples.subarray(offset, Math.min(offset + CHUNK_SAMPLES, sampleCount));
    const encoded = encoder.encodeBuffer(slice);
    if (encoded.length > 0) {
      chunks.push(encoded);
      totalLength += encoded.length;
    }
  }

  const tail = encoder.flush();
  if (tail.length > 0) {
    chunks.push(tail);
    totalLength += tail.length;
  }

  const out = new Uint8Array(totalLength);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

async function generateGeminiTtsMp3(
  text: string,
  accent: "US" | "UK",
  voice: "female" | "male",
  apiKey: string
): Promise<Uint8Array> {
  const voiceName =
    accent === "UK"
      ? voice === "female"
        ? "Aoede"
        : "Charon"
      : voice === "female"
        ? "Kore"
        : "Puck";
  const accentLabel = accent === "UK" ? "British" : "American";
  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: `Say in a clear, natural ${accentLabel} English voice: ${text}` }],
          },
        ],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
        },
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Gemini TTS HTTP ${res.status}`);
  }
  const payload = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
  };
  const inline = payload.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!inline?.data) {
    throw new Error("Empty Gemini TTS audio payload");
  }
  const rawBuf = Buffer.from(inline.data, "base64");
  const mime = (inline.mimeType ?? "").toLowerCase();
  if (mime.includes("mpeg") || mime.includes("mp3")) {
    return new Uint8Array(rawBuf);
  }
  const rateMatch = mime.match(/rate=(\d+)/);
  const sampleRate = rateMatch ? Number.parseInt(rateMatch[1]!, 10) || 24000 : 24000;
  const pcmBuf = mime.includes("wav") ? rawBuf.subarray(44) : rawBuf;
  return pcm16ToMp3(pcmBuf, sampleRate, 64);
}

function loadEnvLocalIfPresent() {
  const candidates = [
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), "../../apps/web/.env.local"),
  ];
  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]!]) {
        process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, "");
      }
    }
  }
}

async function main() {
  loadEnvLocalIfPresent();
  const { level, accent, voice, dryRun } = parseArgs();
  const requested = level
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const targetLevels =
    requested.includes("ALL")
      ? LEVELS
      : requested.filter((l): l is CefrLevel => LEVELS.includes(l as CefrLevel));

  if (targetLevels.length === 0) {
    console.error(`Invalid --level "${level}". Use A1, A2, B1, B2, C1, C2, A1,A2, or ALL.`);
    process.exit(1);
  }

  const allTexts = new Set<string>();
  for (const lvl of targetLevels) {
    for (const t of collectTextsForLevel(lvl)) {
      allTexts.add(t);
    }
  }

  console.log(`Collected ${allTexts.size} unique audio strings for ${targetLevels.join(", ")} (${accent}/${voice}, format: audio/mpeg .mp3).`);
  if (dryRun) {
    console.log("Dry run complete.");
    return;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!supabaseUrl || !serviceKey || !apiKey) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or GEMINI_API_KEY.");
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let hits = 0;
  let generated = 0;
  let failed = 0;

  for (const text of allTexts) {
    const cacheKey = `${accent}|${voice}|normal|${text.toLowerCase()}`;
    const hash = crypto.createHash("sha256").update(cacheKey).digest("hex");
    const folderPath = `${accent}/${voice}`;
    const fileName = `${hash}.mp3`;
    const storagePath = `${folderPath}/${fileName}`;

    const { data: existing } = await supabase.storage
      .from(TTS_BUCKET)
      .list(folderPath, { search: fileName, limit: 1 });

    if (existing && existing.some((f) => f.name === fileName)) {
      hits++;
      continue;
    }

    try {
      const mp3Bytes = await generateGeminiTtsMp3(text, accent, voice, apiKey);
      const { error } = await supabase.storage.from(TTS_BUCKET).upload(storagePath, mp3Bytes, {
        contentType: "audio/mpeg",
        cacheControl: "31536000",
        upsert: true,
      });
      if (error) throw error;
      generated++;
      await new Promise((r) => setTimeout(r, 150));
    } catch (err) {
      failed++;
      console.error(`Failed for "${text.slice(0, 40)}...":`, err);
    }
  }

  console.log(`Done. Cache hits: ${hits}, Generated: ${generated}, Failed: ${failed}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
