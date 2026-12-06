import { NextResponse } from "next/server";
import { z } from "zod";
import { evaluateWritingSubmission } from "@aleng/core";

const tutorRequestSchema = z.object({
  mode: z.enum(["writing", "speaking"]),
  cefr: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  promptSq: z.string().min(1).max(2000),
  userText: z.string().min(1).max(4000),
  contextEn: z.string().max(2000).optional(),
});

const tutorOutputSchema = z.object({
  praiseSq: z.string().min(1),
  correctedEn: z.string().min(1),
  naturalUpgradeEn: z.string().min(1),
  tipsSq: z.array(z.string().min(1)).min(1),
});

type TutorProvider = "gemini" | "openai" | "local";

const LEVEL_UPGRADE_TIP_SQ: Record<string, string> = {
  A1: "Sigurohu që çdo fjali të ketë kryefjalë të qartë ('I', 'she', 'they') dhe nyjat 'a/an' para profesioneve.",
  A2: "Lidh fjalitë e shkurtra me 'because', 'when', ose 'while' dhe verifiko format e rregullta të të shkuarës.",
  B1: "Përdor lidhës kontrasti ('however', 'on the other hand') dhe kohën Present Perfect për përvojat.",
  B2: "Zbut pohimet me 'tend to / likely' dhe përdor kolokacione natyrale ('make a decision', 'do research').",
  C1: "Shto përmbysje retorike ('Not only did...'), emërzim ose fjalor të saktë formal ('mitigate', 'attribute to').",
  C2: "Ruaj regjistrin e njësuar pa përzierje slengu, lidh fjalitë me '; however,' dhe përdor 'lest' pa mohim.",
};

function buildLocalTutorReply(input: z.infer<typeof tutorRequestSchema>) {
  const evalRes = evaluateWritingSubmission({
    text: input.userText,
    minWords: input.mode === "writing" ? 20 : 4,
    requiredKeywords: [],
  });

  const normalizedSentence = input.userText
    .trim()
    .replace(/\bi\b/g, "I")
    .replace(/\s+/g, " ");

  const correctedEn = /[.!?]$/.test(normalizedSentence)
    ? normalizedSentence
    : `${normalizedSentence}.`;

  const naturalUpgradeEn =
    input.cefr === "C1" || input.cefr === "C2"
      ? `In essence, ${correctedEn.charAt(0).toLowerCase()}${correctedEn.slice(1)}`
      : input.cefr === "B1" || input.cefr === "B2"
        ? `From my perspective, ${correctedEn.charAt(0).toLowerCase()}${correctedEn.slice(1)}`
        : correctedEn;

  const tipsSq: string[] = [];
  for (const issue of evalRes.issues) {
    tipsSq.push(issue.suggestionSq);
  }
  tipsSq.push(LEVEL_UPGRADE_TIP_SQ[input.cefr] ?? LEVEL_UPGRADE_TIP_SQ.B1!);

  const praiseSq =
    evalRes.issues.length === 0
      ? `Shkëlqyeshëm (${evalRes.wordCount} fjalë)! Teksti është i pastër nga gabimet tipike shqip–anglisht.`
      : `Përpjekje e mirë (${evalRes.wordCount} fjalë)! Shih ${evalRes.issues.length} sugjerimet më poshtë për saktësi më të lartë.`;

  return {
    provider: "local" as TutorProvider,
    praiseSq,
    correctedEn,
    naturalUpgradeEn,
    tipsSq: tipsSq.slice(0, 3),
  };
}

async function callGeminiTutor(
  apiKey: string,
  input: z.infer<typeof tutorRequestSchema>
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9500);
  try {
    const prompt = [
      "You are an expert Albanian-English bilingual tutor for AlEng.",
      `Mode: ${input.mode} | Target CEFR: ${input.cefr}`,
      `Task prompt (Albanian): ${input.promptSq}`,
      input.contextEn ? `Reference context: ${input.contextEn}` : "",
      `Learner response: ${input.userText}`,
      'Return ONLY JSON with keys: "praiseSq" (Albanian praise + observation), "correctedEn" (grammatically clean version), "naturalUpgradeEn" (native sounding CEFR-level upgrade), "tipsSq" (array of 2 concise tips in Albanian explaining fixes or nuance).',
    ]
      .filter(Boolean)
      .join("\n");

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.4,
          },
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = tutorOutputSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success) return null;
    return { provider: "gemini" as TutorProvider, ...parsed.data };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAiTutor(
  apiKey: string,
  input: z.infer<typeof tutorRequestSchema>
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9500);
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'You are an Albanian-English bilingual language coach. Return JSON with keys: "praiseSq", "correctedEn", "naturalUpgradeEn", "tipsSq" (array of 2 Albanian tips).',
          },
          {
            role: "user",
            content: `Mode: ${input.mode}, CEFR: ${input.cefr}\nPrompt: ${input.promptSq}\nLearner text: ${input.userText}`,
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = data.choices?.[0]?.message?.content;
    if (!rawText) return null;
    const parsed = tutorOutputSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success) return null;
    return { provider: "openai" as TutorProvider, ...parsed.data };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = tutorRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Kërkesë e pavlefshme për AI Tutor." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      const live = await callGeminiTutor(geminiKey, input);
      if (live) return NextResponse.json(live);
    }

    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    if (openaiKey) {
      const live = await callOpenAiTutor(openaiKey, input);
      if (live) return NextResponse.json(live);
    }

    return NextResponse.json(buildLocalTutorReply(input));
  } catch {
    return NextResponse.json(
      { error: "Nuk u arrit të përpunohet përgjigjja." },
      { status: 400 }
    );
  }
}
