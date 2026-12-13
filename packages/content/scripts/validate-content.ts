import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  dialogueSchema,
  falseFriendSchema,
  finalExamSchema,
  getCourseRoot,
  lessonSchema,
  levelSchema,
  placementTestSchema,
  pronDrillSchema,
  readingSchema,
  speakingScenarioSchema,
  unitSchema,
  writingPromptSchema,
  type DialogueData,
  type Exercise,
  type ReadingData,
} from "../src/index";

type SpeakingScenarioData = z.infer<typeof speakingScenarioSchema>;
type WritingPromptData = z.infer<typeof writingPromptSchema>;

const errors: string[] = [];
const seenIds = {
  level: new Set<string>(),
  unit: new Set<string>(),
  lesson: new Set<string>(),
  exercise: new Set<string>(),
  vocab: new Set<string>(),
  phrase: new Set<string>(),
  grammar: new Set<string>(),
  reading: new Set<string>(),
  dialogue: new Set<string>(),
  pronDrill: new Set<string>(),
  falseFriend: new Set<string>(),
  writingPrompt: new Set<string>(),
  speakingScenario: new Set<string>(),
  placementTest: new Set<string>(),
  finalExam: new Set<string>(),
};

function norm(s: string | undefined | null): string {
  return String(s ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function recordUnique(
  kind: keyof typeof seenIds,
  id: string,
  context: string
): void {
  if (seenIds[kind].has(id)) {
    errors.push(`Duplicate ${kind} id "${id}" in ${context}`);
  } else {
    seenIds[kind].add(id);
  }
}

function readJsonSafe(filePath: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as unknown;
  } catch (err) {
    errors.push(
      `Invalid JSON at ${filePath}: ${err instanceof Error ? err.message : String(err)}`
    );
    return null;
  }
}

function getExerciseExpectedAnswer(ex: Exercise): string {
  switch (ex.kind) {
    case "multiple_choice":
    case "listen_select":
      return norm(ex.options[ex.correctIndex] ?? "");
    case "fill_blank":
      return norm(ex.accepted.join("|"));
    case "translate_sq_en":
    case "word_bank":
    case "reorder_sentence":
      return norm(ex.acceptedEn.join("|"));
    case "translate_en_sq":
      return norm(ex.acceptedSq.join("|"));
    case "match_pairs":
      return norm(
        ex.pairs
          .map((p) => `${p.en}=${p.sq}`)
          .sort()
          .join("|")
      );
  }
}

function getExercisePromptKey(ex: Exercise): string {
  if (ex.kind === "translate_en_sq") {
    return norm(ex.promptEn);
  }
  return norm(ex.promptSq);
}

function getExerciseSearchableText(ex: Exercise): string {
  const parts: string[] = [];
  if ("promptSq" in ex && ex.promptSq) parts.push(ex.promptSq);
  if ("promptEn" in ex && ex.promptEn) parts.push(ex.promptEn);
  if ("audioTextEn" in ex && ex.audioTextEn) parts.push(ex.audioTextEn);
  if ("sentenceWithBlank" in ex && ex.sentenceWithBlank) parts.push(ex.sentenceWithBlank);
  if ("options" in ex && Array.isArray(ex.options)) parts.push(...ex.options);
  if ("accepted" in ex && Array.isArray(ex.accepted)) parts.push(...ex.accepted);
  if ("acceptedEn" in ex && Array.isArray(ex.acceptedEn)) parts.push(...ex.acceptedEn);
  if ("acceptedSq" in ex && Array.isArray(ex.acceptedSq)) parts.push(...ex.acceptedSq);
  if ("tokens" in ex && Array.isArray(ex.tokens)) parts.push(ex.tokens.join(" "));
  if ("pairs" in ex && Array.isArray(ex.pairs)) {
    for (const p of ex.pairs) {
      parts.push(p.en, p.sq);
    }
  }
  return norm(parts.join(" "));
}

function extractNgrams(text: string, n = 3): string[] {
  const words = norm(text)
    .replace(/[^a-z0-9ëç\s'-]/gi, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const out: string[] = [];
  for (let i = 0; i <= words.length - n; i++) {
    out.push(words.slice(i, i + n).join(" "));
  }
  return out;
}

function buildRefMatcher(refItem: {
  kind: "dialogue" | "reading" | "speaking" | "writing";
  data: DialogueData | ReadingData | SpeakingScenarioData | WritingPromptData;
}): (ex: Exercise) => boolean {
  const phrases = new Set<string>();
  const keyWords = new Set<string>();

  const addText = (txt: string | undefined) => {
    if (!txt) return;
    const n = norm(txt);
    if (n.length >= 12) phrases.add(n);
    for (const ng of extractNgrams(txt, 3)) {
      if (ng.length >= 10) phrases.add(ng);
    }
  };

  if (refItem.kind === "dialogue") {
    const d = refItem.data as DialogueData;
    addText(d.titleEn);
    addText(d.titleSq);
    for (const ln of d.transcript) {
      addText(ln.textEn);
      addText(ln.translationSq);
    }
    for (const q of d.quiz) {
      addText(q.promptSq);
      for (const o of q.options) addText(o);
    }
  } else if (refItem.kind === "reading") {
    const r = refItem.data as ReadingData;
    addText(r.titleEn);
    addText(r.titleSq);
    for (const p of r.paragraphs) {
      addText(p.textEn);
      addText(p.translationSq);
    }
    for (const g of r.glossary) {
      keyWords.add(norm(g.word));
      addText(g.exampleEn);
      addText(g.exampleSq);
    }
    for (const q of r.quiz) {
      addText(q.promptSq);
      for (const o of q.options) addText(o);
    }
  } else if (refItem.kind === "speaking") {
    const s = refItem.data as SpeakingScenarioData;
    addText(s.titleSq);
    for (const tp of s.targetPhrases) addText(tp);
    for (const t of s.turns) {
      addText(t.aiTextEn);
      addText(t.aiTranslationSq);
      addText(t.sampleReplyEn);
      addText(t.goalSq);
    }
  } else if (refItem.kind === "writing") {
    const w = refItem.data as WritingPromptData;
    addText(w.titleSq);
    addText(w.modelAnswerEn);
    addText(w.modelAnswerSq);
    for (const kw of w.requiredKeywords) {
      keyWords.add(norm(kw.word));
      addText(kw.labelSq);
    }
  }

  return (ex: Exercise) => {
    const hay = getExerciseSearchableText(ex);
    const hayClean = hay.replace(/[^a-z0-9ëç\s'-]/gi, " ").replace(/\s+/g, " ");
    for (const ph of phrases) {
      if (hay.includes(ph) || hayClean.includes(ph)) {
        return true;
      }
    }
    for (const kw of keyWords) {
      const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (kw.length >= 3 && new RegExp(`\\b${esc}\\b`, "i").test(hay)) {
        return true;
      }
    }
    return false;
  };
}

const courseRoot = getCourseRoot();
const levelDirs = fs
  .readdirSync(courseRoot, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .sort((a, b) => a.name.localeCompare(b.name));

if (levelDirs.length === 0) {
  errors.push(`No level directories found in ${courseRoot}`);
}

// Preload all false friends across all levels so ALB_FALSE_FRIEND validation is exact
const globalFalseFriendWords = new Set<string>();
for (const levelDir of levelDirs) {
  const ffPath = path.join(courseRoot, levelDir.name, "practice", "false-friends.json");
  if (!fs.existsSync(ffPath)) continue;
  const raw = readJsonSafe(ffPath);
  if (!raw) continue;
  const parsed = z.array(falseFriendSchema).safeParse(raw);
  if (parsed.success) {
    for (const ff of parsed.data) {
      const cleaned = ff.en.replace(/\([^)]*\)/g, "");
      for (const part of cleaned.split("/")) {
        const w = norm(part);
        if (w) globalFalseFriendWords.add(w);
      }
    }
  }
}

function matchesFalseFriendWord(text: string): boolean {
  const hay = norm(text);
  for (const w of globalFalseFriendWords) {
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${esc}(?:s|es|ed|ing)?\\b`, "i").test(hay)) {
      return true;
    }
  }
  return false;
}

// Track A1-A2-B1 combined lemmas so no lemma is introduced as new in two units across A1-B1
const a1a2b1Lemmas = new Map<string, string>();

for (const levelDir of levelDirs) {
  const levelPath = path.join(courseRoot, levelDir.name);
  const levelJsonPath = path.join(levelPath, "level.json");

  if (!fs.existsSync(levelJsonPath)) {
    errors.push(`Missing level.json in ${levelPath}`);
    continue;
  }

  const levelRaw = readJsonSafe(levelJsonPath);
  if (!levelRaw) continue;

  const parsedLevel = levelSchema.safeParse(levelRaw);
  if (!parsedLevel.success) {
    errors.push(
      `Schema error in ${levelJsonPath}:\n${parsedLevel.error.issues
        .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
        .join("\n")}`
    );
    continue;
  }

  const level = parsedLevel.data;
  recordUnique("level", level.id, levelJsonPath);

  // Load practice items for this level FIRST so refId lessons can be validated against them
  const refLookup = new Map<
    string,
    {
      kind: "dialogue" | "reading" | "speaking" | "writing";
      data: DialogueData | ReadingData | SpeakingScenarioData | WritingPromptData;
    }
  >();

  const practiceDir = path.join(levelPath, "practice");
  if (fs.existsSync(practiceDir)) {
    const readingsDir = path.join(practiceDir, "readings");
    if (fs.existsSync(readingsDir)) {
      for (const file of fs.readdirSync(readingsDir).filter((f) => f.endsWith(".json"))) {
        const filePath = path.join(readingsDir, file);
        const raw = readJsonSafe(filePath);
        if (!raw) continue;
        const parsed = readingSchema.safeParse(raw);
        if (!parsed.success) {
          errors.push(
            `Schema error in ${filePath}:\n${parsed.error.issues
              .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
              .join("\n")}`
          );
          continue;
        }
        const reading = parsed.data;
        recordUnique("reading", reading.id, filePath);
        refLookup.set(reading.id, { kind: "reading", data: reading });
        const fullText = reading.paragraphs.map((p) => p.textEn).join(" ").toLowerCase();
        for (const entry of reading.glossary) {
          const escaped = entry.word.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          if (!new RegExp(`\\b${escaped}\\b`, "i").test(fullText)) {
            errors.push(
              `Reading "${reading.id}" glossary word "${entry.word}" not found verbatim in paragraphs (${filePath})`
            );
          }
        }
        for (const q of reading.quiz) {
          if (q.correctIndex >= q.options.length) {
            errors.push(`Reading "${reading.id}" quiz "${q.id}" has invalid correctIndex`);
          }
        }
      }
    }

    const dialoguesDir = path.join(practiceDir, "dialogues");
    if (fs.existsSync(dialoguesDir)) {
      for (const file of fs.readdirSync(dialoguesDir).filter((f) => f.endsWith(".json"))) {
        const filePath = path.join(dialoguesDir, file);
        const raw = readJsonSafe(filePath);
        if (!raw) continue;
        const parsed = dialogueSchema.safeParse(raw);
        if (!parsed.success) {
          errors.push(
            `Schema error in ${filePath}:\n${parsed.error.issues
              .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
              .join("\n")}`
          );
          continue;
        }
        const dialogue = parsed.data;
        recordUnique("dialogue", dialogue.id, filePath);
        refLookup.set(dialogue.id, { kind: "dialogue", data: dialogue });
        const speakerIds = new Set(dialogue.speakers.map((s) => s.id));
        for (const line of dialogue.transcript) {
          if (!speakerIds.has(line.speakerId)) {
            errors.push(`Dialogue "${dialogue.id}" references unknown speakerId "${line.speakerId}"`);
          }
        }
        for (const q of dialogue.quiz) {
          if (q.correctIndex >= q.options.length) {
            errors.push(`Dialogue "${dialogue.id}" quiz "${q.id}" has invalid correctIndex`);
          }
        }
      }
    }

    const pronDir = path.join(practiceDir, "pron-drills");
    if (fs.existsSync(pronDir)) {
      for (const file of fs.readdirSync(pronDir).filter((f) => f.endsWith(".json"))) {
        const filePath = path.join(pronDir, file);
        const raw = readJsonSafe(filePath);
        if (!raw) continue;
        const parsed = pronDrillSchema.safeParse(raw);
        if (!parsed.success) {
          errors.push(
            `Schema error in ${filePath}:\n${parsed.error.issues
              .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
              .join("\n")}`
          );
          continue;
        }
        recordUnique("pronDrill", parsed.data.id, filePath);
      }
    }

    const ffPath = path.join(practiceDir, "false-friends.json");
    if (fs.existsSync(ffPath)) {
      const raw = readJsonSafe(ffPath);
      if (raw) {
        const parsed = z.array(falseFriendSchema).safeParse(raw);
        if (!parsed.success) {
          errors.push(
            `Schema error in ${ffPath}:\n${parsed.error.issues
              .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
              .join("\n")}`
          );
        } else {
          for (const ff of parsed.data) {
            recordUnique("falseFriend", ff.id, ffPath);
          }
        }
      }
    }

    const writingDir = path.join(practiceDir, "writing");
    if (fs.existsSync(writingDir)) {
      for (const file of fs.readdirSync(writingDir).filter((f) => f.endsWith(".json"))) {
        const filePath = path.join(writingDir, file);
        const raw = readJsonSafe(filePath);
        if (!raw) continue;
        const parsed = writingPromptSchema.safeParse(raw);
        if (!parsed.success) {
          errors.push(
            `Schema error in ${filePath}:\n${parsed.error.issues
              .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
              .join("\n")}`
          );
          continue;
        }
        recordUnique("writingPrompt", parsed.data.id, filePath);
        refLookup.set(parsed.data.id, { kind: "writing", data: parsed.data });
      }
    }

    const speakingDir = path.join(practiceDir, "speaking");
    if (fs.existsSync(speakingDir)) {
      for (const file of fs.readdirSync(speakingDir).filter((f) => f.endsWith(".json"))) {
        const filePath = path.join(speakingDir, file);
        const raw = readJsonSafe(filePath);
        if (!raw) continue;
        const parsed = speakingScenarioSchema.safeParse(raw);
        if (!parsed.success) {
          errors.push(
            `Schema error in ${filePath}:\n${parsed.error.issues
              .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
              .join("\n")}`
          );
          continue;
        }
        recordUnique("speakingScenario", parsed.data.id, filePath);
        refLookup.set(parsed.data.id, { kind: "speaking", data: parsed.data });
      }
    }

    const placementPath = path.join(practiceDir, "placement-test.json");
    if (fs.existsSync(placementPath)) {
      const raw = readJsonSafe(placementPath);
      if (raw) {
        const parsed = placementTestSchema.safeParse(raw);
        if (!parsed.success) {
          errors.push(
            `Schema error in ${placementPath}:\n${parsed.error.issues
              .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
              .join("\n")}`
          );
        } else {
          recordUnique("placementTest", parsed.data.id, placementPath);
          for (const q of parsed.data.questions) {
            if (q.correctIndex >= q.options.length) {
              errors.push(`Placement question "${q.id}" has invalid correctIndex`);
            }
          }
        }
      }
    }

    const finalExamPath = path.join(practiceDir, "final-exam.json");
    if (fs.existsSync(finalExamPath)) {
      const raw = readJsonSafe(finalExamPath);
      if (raw) {
        const parsed = finalExamSchema.safeParse(raw);
        if (!parsed.success) {
          errors.push(
            `Schema error in ${finalExamPath}:\n${parsed.error.issues
              .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
              .join("\n")}`
          );
        } else {
          const exam = parsed.data;
          recordUnique("finalExam", exam.id, finalExamPath);
          if (exam.cefr !== level.code) {
            errors.push(
              `Final exam "${exam.id}" has cefr "${exam.cefr}", expected "${level.code}"`
            );
          }
          const passageWordRanges: Record<string, [number, number]> = {
            A1: [80, 120],
            A2: [120, 180],
            B1: [200, 280],
            B2: [280, 380],
            C1: [350, 450],
            C2: [400, 550],
          };
          const passageIds = new Set<string>();
          const passageQuestionCounts = new Map<string, number>();
          const [minW, maxW] = passageWordRanges[exam.cefr] ?? [80, 600];
          for (const passage of exam.readingPassages) {
            if (passageIds.has(passage.id)) {
              errors.push(`Final exam "${exam.id}" has duplicate passage id "${passage.id}"`);
            }
            passageIds.add(passage.id);
            passageQuestionCounts.set(passage.id, 0);
            const wc = passage.textEn.trim().split(/\s+/).filter(Boolean).length;
            if (wc < minW || wc > maxW) {
              errors.push(
                `Final exam "${exam.id}" passage "${passage.id}" has ${wc} words (expected ${minW}-${maxW} for ${exam.cefr})`
              );
            }
          }

          const qIds = new Set<string>();
          const skillCounts = { vocab: 0, grammar: 0, reading: 0, listening: 0 };
          const skillDominantLongest = { vocab: 0, grammar: 0, reading: 0, listening: 0 };
          const skillStrictLongest = { vocab: 0, grammar: 0, reading: 0, listening: 0 };
          const skillUniqueShortest = { vocab: 0, grammar: 0, reading: 0, listening: 0 };
          const skillStrictShortest = { vocab: 0, grammar: 0, reading: 0, listening: 0 };
          const skillDominantShortest = { vocab: 0, grammar: 0, reading: 0, listening: 0 };
          const lengthRankCounts = [0, 0, 0, 0];
          const examCorrectIdxCounts = [0, 0, 0, 0];
          let totalDominantLongest = 0;
          let totalStrictLongest = 0;
          let totalUniqueShortest = 0;
          let totalStrictShortest = 0;
          let totalDominantShortest = 0;

          for (const q of exam.questions) {
            if (qIds.has(q.id)) {
              errors.push(`Final exam "${exam.id}" has duplicate question id "${q.id}"`);
            }
            qIds.add(q.id);
            if (q.correctIndex < 0 || q.correctIndex >= q.options.length) {
              errors.push(`Final exam "${exam.id}" question "${q.id}" has invalid correctIndex`);
            }
            const normOpts = q.options.map((o) => o.trim().toLowerCase());
            if (new Set(normOpts).size !== normOpts.length) {
              errors.push(`Final exam "${exam.id}" question "${q.id}" has duplicate options`);
            }
            if (q.options.some((o) => /\(incorrect/i.test(o))) {
              errors.push(`Final exam "${exam.id}" question "${q.id}" has "(incorrect..." label`);
            }
            if (q.skill === "listening" && !q.audioTextEn) {
              errors.push(`Final exam "${exam.id}" listening question "${q.id}" missing audioTextEn`);
            }
            if (q.skill === "reading") {
              if (!q.passageId || !passageIds.has(q.passageId)) {
                errors.push(`Final exam "${exam.id}" reading question "${q.id}" missing valid passageId`);
              } else {
                passageQuestionCounts.set(
                  q.passageId,
                  (passageQuestionCounts.get(q.passageId) ?? 0) + 1
                );
              }
            }

            const lens = q.options.map((o) => o.trim().length);
            const maxLen = Math.max(...lens);
            const minLen = Math.min(...lens);
            const corrLen = lens[q.correctIndex] ?? 0;
            const otherLens = lens.filter((_, i) => i !== q.correctIndex);
            const otherMax = otherLens.length > 0 ? Math.max(...otherLens) : 0;
            const otherMin = otherLens.length > 0 ? Math.min(...otherLens) : 0;

            if (corrLen === maxLen) {
              totalStrictLongest += 1;
              skillStrictLongest[q.skill] += 1;
              if (corrLen > otherMax * 1.2) {
                totalDominantLongest += 1;
                skillDominantLongest[q.skill] += 1;
              }
            }
            if (corrLen === minLen) {
              totalStrictShortest += 1;
              skillStrictShortest[q.skill] += 1;
            }
            if (otherLens.length > 0 && corrLen < otherMin) {
              totalUniqueShortest += 1;
              skillUniqueShortest[q.skill] += 1;
              if (otherMin > corrLen * 1.2) {
                totalDominantShortest += 1;
                skillDominantShortest[q.skill] += 1;
              }
            }

            if (q.options.length === 4 && q.correctIndex >= 0 && q.correctIndex < 4) {
              examCorrectIdxCounts[q.correctIndex] = (examCorrectIdxCounts[q.correctIndex] ?? 0) + 1;
              const sortedLens = lens
                .map((len, idx) => ({ len, idx }))
                .sort((a, b) => a.len - b.len || a.idx - b.idx);
              const rankPos = sortedLens.findIndex((entry) => entry.idx === q.correctIndex);
              if (rankPos >= 0 && rankPos < 4) {
                lengthRankCounts[rankPos] = (lengthRankCounts[rankPos] ?? 0) + 1;
              }
            }

            skillCounts[q.skill] += 1;
          }

          for (const [pid, cnt] of passageQuestionCounts) {
            if (cnt < 5) {
              errors.push(`Final exam "${exam.id}" passage "${pid}" has only ${cnt} reading questions (expected >= 5)`);
            }
          }

          const totalQ = Math.max(1, exam.questions.length);
          const totalDomPct = totalDominantLongest / totalQ;
          const totalStrictPct = totalStrictLongest / totalQ;
          const totalUniqShortPct = totalUniqueShortest / totalQ;
          const totalStrictShortPct = totalStrictShortest / totalQ;
          const totalDomShortPct = totalDominantShortest / totalQ;

          if (totalDomPct > 0.3) {
            errors.push(
              `Final exam "${exam.id}" has ${(totalDomPct * 100).toFixed(1)}% questions where correct option is >20% longer than 2nd longest (max 30%)`
            );
          }
          if (totalStrictPct >= 0.4) {
            errors.push(
              `Final exam "${exam.id}" has ${(totalStrictPct * 100).toFixed(1)}% questions where correct option is longest (must be < 40%)`
            );
          }
          if (totalUniqShortPct >= 0.4) {
            errors.push(
              `Final exam "${exam.id}" has ${(totalUniqShortPct * 100).toFixed(1)}% questions where correct option is uniquely shortest (must be < 40%)`
            );
          }
          if (totalStrictShortPct >= 0.4) {
            errors.push(
              `Final exam "${exam.id}" has ${(totalStrictShortPct * 100).toFixed(1)}% questions where correct option is shortest (must be < 40%)`
            );
          }
          if (totalDomShortPct > 0.3) {
            errors.push(
              `Final exam "${exam.id}" has ${(totalDomShortPct * 100).toFixed(1)}% questions where correct option is >20% shorter than 2nd shortest (max 30%)`
            );
          }
          for (let rank = 0; rank < 4; rank++) {
            const rankPct = (lengthRankCounts[rank] ?? 0) / totalQ;
            if (rankPct < 0.15 || rankPct > 0.35) {
              errors.push(
                `Final exam "${exam.id}" length rank ${rank + 1} (1=shortest..4=longest) is ${(rankPct * 100).toFixed(1)}% (must be between 15% and 35%)`
              );
            }
          }
          for (let idx = 0; idx < 4; idx++) {
            const idxPct = (examCorrectIdxCounts[idx] ?? 0) / totalQ;
            if (idxPct >= 0.4) {
              errors.push(
                `Final exam "${exam.id}" has ${(idxPct * 100).toFixed(1)}% answers at correctIndex=${idx} (must be < 40%)`
              );
            }
          }
          for (const sk of ["vocab", "grammar", "reading", "listening"] as const) {
            const minReq = exam.minPerSkill[sk];
            if (skillCounts[sk] < minReq) {
              errors.push(
                `Final exam "${exam.id}" expected at least ${minReq} "${sk}" questions, got ${skillCounts[sk]}`
              );
            }
            const skDenom = Math.max(1, skillCounts[sk]);
            const skDomPct = skillDominantLongest[sk] / skDenom;
            const skStrictPct = skillStrictLongest[sk] / skDenom;
            const skUniqShortPct = skillUniqueShortest[sk] / skDenom;
            const skStrictShortPct = skillStrictShortest[sk] / skDenom;
            const skDomShortPct = skillDominantShortest[sk] / skDenom;
            if (skDomPct > 0.3) {
              errors.push(
                `Final exam "${exam.id}" skill "${sk}" has ${(skDomPct * 100).toFixed(1)}% dominant-longest correct options (max 30%)`
              );
            }
            if (skStrictPct >= 0.4) {
              errors.push(
                `Final exam "${exam.id}" skill "${sk}" has ${(skStrictPct * 100).toFixed(1)}% longest-correct options (must be < 40%)`
              );
            }
            if (skUniqShortPct >= 0.4) {
              errors.push(
                `Final exam "${exam.id}" skill "${sk}" has ${(skUniqShortPct * 100).toFixed(1)}% uniquely-shortest correct options (must be < 40%)`
              );
            }
            if (skStrictShortPct >= 0.4) {
              errors.push(
                `Final exam "${exam.id}" skill "${sk}" has ${(skStrictShortPct * 100).toFixed(1)}% shortest-correct options (must be < 40%)`
              );
            }
            if (skDomShortPct > 0.3) {
              errors.push(
                `Final exam "${exam.id}" skill "${sk}" has ${(skDomShortPct * 100).toFixed(1)}% dominant-shortest correct options (max 30%)`
              );
            }
          }
        }
      }
    }
  }

  // Per-level trackers for content quality rules
  const levelLemmas = new Map<string, string>();
  const levelExerciseSigs = new Map<string, string>();
  const mcqIndexCounts = [0, 0, 0, 0];
  let mcqTotal = 0;
  let mcqLongestStrict = 0;
  let mcqShortestStrict = 0;
  const lsIndexCounts = [0, 0, 0, 0];
  let lsTotal = 0;

  const unitDirs = fs
    .readdirSync(levelPath, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "practice")
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const unitDir of unitDirs) {
    const unitPath = path.join(levelPath, unitDir.name);
    const unitJsonPath = path.join(unitPath, "unit.json");

    if (!fs.existsSync(unitJsonPath)) {
      errors.push(`Missing unit.json in ${unitPath}`);
      continue;
    }

    const unitRaw = readJsonSafe(unitJsonPath);
    if (!unitRaw) continue;

    const parsedUnit = unitSchema.safeParse(unitRaw);
    if (!parsedUnit.success) {
      errors.push(
        `Schema error in ${unitJsonPath}:\n${parsedUnit.error.issues
          .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
          .join("\n")}`
      );
      continue;
    }

    const unit = parsedUnit.data;
    recordUnique("unit", unit.id, unitJsonPath);

    const declaredInLevel = level.units.some(
      (u) => u.id === unit.id && u.slug === unit.slug
    );
    if (!declaredInLevel) {
      errors.push(
        `Unit "${unit.id}" (${unit.slug}) is not declared in ${levelJsonPath}`
      );
    }

    const lessonsDir = path.join(unitPath, "lessons");
    if (!fs.existsSync(lessonsDir)) {
      errors.push(`Missing lessons/ directory in ${unitPath}`);
      continue;
    }

    const lessonFiles = fs
      .readdirSync(lessonsDir)
      .filter((f) => f.endsWith(".json"))
      .sort();
    const loadedLessonIds = new Set<string>();
    const unitLemmas = new Set<string>();
    const unitDistractorGroups = new Map<string, number>();

    for (const file of lessonFiles) {
      const lessonPath = path.join(lessonsDir, file);
      const lessonRaw = readJsonSafe(lessonPath);
      if (!lessonRaw) continue;

      const parsedLesson = lessonSchema.safeParse(lessonRaw);
      if (!parsedLesson.success) {
        errors.push(
          `Schema error in ${lessonPath}:\n${parsedLesson.error.issues
            .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
            .join("\n")}`
        );
        continue;
      }

      const lesson = parsedLesson.data;
      recordUnique("lesson", lesson.id, lessonPath);
      loadedLessonIds.add(lesson.id);

      if (lesson.unitId !== unit.id) {
        errors.push(
          `Lesson "${lesson.id}" has unitId "${lesson.unitId}", expected "${unit.id}"`
        );
      }

      if (!unit.lessonIds.includes(lesson.id)) {
        errors.push(
          `Lesson "${lesson.id}" in ${lessonPath} is not listed in ${unitJsonPath} lessonIds`
        );
      }

      for (const vocab of lesson.vocabItems ?? []) {
        recordUnique("vocab", vocab.id, lessonPath);
        unitLemmas.add(norm(vocab.lemma));
      }
      for (const phrase of lesson.phrases ?? []) {
        recordUnique("phrase", phrase.id, lessonPath);
      }
      if (lesson.grammarTopic) {
        recordUnique("grammar", lesson.grammarTopic.id, lessonPath);
      }

      for (const blk of lesson.learn ?? []) {
        if (blk.kind === "check") {
          if (blk.correctIndex < 0 || blk.correctIndex >= blk.options.length) {
            errors.push(
              `Lesson "${lesson.id}" learn check block has out-of-bounds correctIndex ${blk.correctIndex} (${lessonPath})`
            );
          }
          const normOpts = blk.options.map((o) => o.trim().toLowerCase());
          if (new Set(normOpts).size !== normOpts.length) {
            errors.push(
              `Lesson "${lesson.id}" learn check block has duplicate options (${lessonPath})`
            );
          }
        }
      }

      // If lesson has refId, validate reference exists and >= 8 of 12 exercises reference it
      let refMatcher: ((ex: Exercise) => boolean) | null = null;
      let refMatchedCount = 0;
      if (lesson.refId) {
        const refEntry = refLookup.get(lesson.refId);
        if (!refEntry) {
          errors.push(
            `Lesson "${lesson.id}" references unknown refId "${lesson.refId}" (${lessonPath})`
          );
        } else {
          refMatcher = buildRefMatcher(refEntry);
        }
      }

      for (const ex of lesson.exercises) {
        recordUnique("exercise", ex.id, lessonPath);

        // Rule: no duplicate (kind + promptSq + expectedAnswer) within the same level
        const sig = `${ex.kind}||${getExercisePromptKey(ex)}||${getExerciseExpectedAnswer(ex)}`;
        if (levelExerciseSigs.has(sig)) {
          errors.push(
            `Duplicate exercise in level ${level.code}: "${ex.id}" matches "${levelExerciseSigs.get(sig)}" (${lessonPath})`
          );
        } else {
          levelExerciseSigs.set(sig, ex.id);
        }

        // Rule: ALB_FALSE_FRIEND only for words in false-friends.json
        if (ex.errorTags.includes("ALB_FALSE_FRIEND")) {
          const testedText = `${"promptSq" in ex ? ex.promptSq : ""} ${"promptEn" in ex ? (ex.promptEn ?? "") : ""} ${"audioTextEn" in ex ? ex.audioTextEn : ""} ${"sentenceWithBlank" in ex ? ex.sentenceWithBlank : ""} ${"acceptedEn" in ex ? ex.acceptedEn.join(" ") : ""} ${"accepted" in ex ? ex.accepted.join(" ") : ""}`;
          if (!matchesFalseFriendWord(testedText)) {
            errors.push(
              `Exercise "${ex.id}" in ${lessonPath} has ALB_FALSE_FRIEND tag without referencing any word from false-friends.json`
            );
          }
        }

        if (refMatcher && refMatcher(ex)) {
          refMatchedCount += 1;
        }

        if (ex.kind === "multiple_choice" || ex.kind === "listen_select") {
          if (ex.correctIndex < 0 || ex.correctIndex >= ex.options.length) {
            errors.push(
              `Exercise "${ex.id}" in ${lessonPath} has out-of-bounds correctIndex ${ex.correctIndex} (options.length=${ex.options.length})`
            );
          }
          if (ex.kind === "multiple_choice" && ex.options.length < 4) {
            errors.push(
              `Exercise "${ex.id}" in ${lessonPath} is multiple_choice with ${ex.options.length} options (minimum 4)`
            );
          }
          const normOpts = ex.options.map((o) => o.trim().toLowerCase());
          if (new Set(normOpts).size !== normOpts.length) {
            errors.push(
              `Exercise "${ex.id}" in ${lessonPath} has duplicate options`
            );
          }
          if (ex.options.some((o) => /\(incorrect/i.test(o))) {
            errors.push(
              `Exercise "${ex.id}" in ${lessonPath} has an option containing "(incorrect..."`
            );
          }
          // Rule: track distractor group repetition within unit (max 3)
          if (ex.options.length >= 4 && ex.correctIndex >= 0 && ex.correctIndex < ex.options.length) {
            const distKey = ex.options
              .filter((_, i) => i !== ex.correctIndex)
              .map((o) => norm(o))
              .sort()
              .join("||");
            unitDistractorGroups.set(
              distKey,
              (unitDistractorGroups.get(distKey) ?? 0) + 1
            );
          }
          // Track correctIndex distribution (and MCQ option-length balance) per level
          if (ex.options.length === 4 && ex.correctIndex >= 0 && ex.correctIndex < 4) {
            if (ex.kind === "multiple_choice") {
              mcqTotal += 1;
              mcqIndexCounts[ex.correctIndex] = (mcqIndexCounts[ex.correctIndex] ?? 0) + 1;
              const optLens = ex.options.map((o) => o.trim().length);
              const cLen = optLens[ex.correctIndex] ?? 0;
              if (cLen === Math.max(...optLens)) mcqLongestStrict += 1;
              if (cLen === Math.min(...optLens)) mcqShortestStrict += 1;
            } else {
              lsTotal += 1;
              lsIndexCounts[ex.correctIndex] = (lsIndexCounts[ex.correctIndex] ?? 0) + 1;
            }
          }
        }
        if (ex.kind === "translate_sq_en") {
          if (ex.acceptedEn.length === 0 || ex.acceptedEn.some((a) => !a.trim())) {
            errors.push(
              `Exercise "${ex.id}" in ${lessonPath} has empty acceptedEn`
            );
          }
        }
        if (ex.kind === "word_bank" || ex.kind === "reorder_sentence") {
          if (ex.acceptedEn.length === 0 || ex.acceptedEn.some((a) => !a.trim())) {
            errors.push(
              `Exercise "${ex.id}" in ${lessonPath} has empty acceptedEn`
            );
          }
          if (ex.tokens.some((t) => /[.!?,;:]+$/.test(t.trim()))) {
            errors.push(
              `Exercise "${ex.id}" in ${lessonPath} has token(s) with trailing punctuation`
            );
          }
          if (ex.kind === "word_bank" && ex.acceptedEn[0]) {
            const ansWordCount = ex.acceptedEn[0].trim().split(/\s+/).length;
            if (ex.tokens.length <= ansWordCount) {
              errors.push(
                `Exercise "${ex.id}" in ${lessonPath} is word_bank without distractor tokens`
              );
            }
          }
        }
        if (ex.kind === "match_pairs") {
          const pairIds = new Set(ex.pairs.map((p) => p.id));
          if (pairIds.size !== ex.pairs.length) {
            errors.push(
              `Exercise "${ex.id}" in ${lessonPath} has duplicate pair IDs`
            );
          }
        }
      }

      if (lesson.refId && refMatcher) {
        const minRequired = Math.min(8, Math.ceil(lesson.exercises.length * (8 / 12)));
        if (refMatchedCount < minRequired) {
          errors.push(
            `Lesson "${lesson.id}" with refId "${lesson.refId}" only has ${refMatchedCount}/${lesson.exercises.length} exercises referencing the linked item (minimum ${minRequired})`
          );
        }
      }
    }

    // Rule: no distractor group repeated > 3 times within a unit
    for (const [grp, cnt] of unitDistractorGroups) {
      if (cnt > 3) {
        errors.push(
          `Unit "${unit.id}" repeats distractor group [${grp}] ${cnt} times (maximum 3)`
        );
      }
    }

    // Rule: no new lemma repeated across units of the same level (and across A1-B1 combined)
    for (const lm of unitLemmas) {
      if (levelLemmas.has(lm)) {
        errors.push(
          `Lemma "${lm}" repeated across units in ${level.code}: "${levelLemmas.get(lm)}" and "${unit.id}"`
        );
      } else {
        levelLemmas.set(lm, unit.id);
      }
      if (level.code === "A1" || level.code === "A2" || level.code === "B1") {
        if (a1a2b1Lemmas.has(lm)) {
          errors.push(
            `Lemma "${lm}" repeated across A1-B1 units: "${a1a2b1Lemmas.get(lm)}" and "${unit.id}"`
          );
        } else {
          a1a2b1Lemmas.set(lm, unit.id);
        }
      }
    }

    if (level.code === "B1") {
      if (unit.lessonIds.length < 10) {
        errors.push(`B1 unit "${unit.id}" has only ${unit.lessonIds.length} lessons (minimum 10)`);
      }
      if (unitLemmas.size < 50) {
        errors.push(`B1 unit "${unit.id}" has only ${unitLemmas.size} unique lemmas (minimum 50)`);
      }
    }

    for (const declaredLessonId of unit.lessonIds) {
      if (!loadedLessonIds.has(declaredLessonId)) {
        errors.push(
          `Unit "${unit.id}" declares lessonId "${declaredLessonId}" which was not found in ${lessonsDir}`
        );
      }
    }
  }

  // Rule: no correctIndex position > 35% per level for multiple_choice or listen_select
  if (mcqTotal >= 12) {
    for (let idx = 0; idx < 4; idx++) {
      const pct = (mcqIndexCounts[idx] ?? 0) / mcqTotal;
      if (pct > 0.35) {
        errors.push(
          `Level ${level.code} multiple_choice has ${(pct * 100).toFixed(1)}% answers at correctIndex=${idx} (max 35%)`
        );
      }
    }
    if (level.code === "B1") {
      const longPct = mcqLongestStrict / mcqTotal;
      const shortPct = mcqShortestStrict / mcqTotal;
      if (longPct >= 0.4) {
        errors.push(
          `Level B1 lesson multiple_choice has ${(longPct * 100).toFixed(1)}% longest-correct options (must be < 40%)`
        );
      }
      if (shortPct >= 0.4) {
        errors.push(
          `Level B1 lesson multiple_choice has ${(shortPct * 100).toFixed(1)}% shortest-correct options (must be < 40%)`
        );
      }
    }
  }
  if (lsTotal >= 12) {
    for (let idx = 0; idx < 4; idx++) {
      const pct = (lsIndexCounts[idx] ?? 0) / lsTotal;
      if (pct > 0.35) {
        errors.push(
          `Level ${level.code} listen_select has ${(pct * 100).toFixed(1)}% answers at correctIndex=${idx} (max 35%)`
        );
      }
    }
  }
}

if (errors.length > 0) {
  console.error(
    `Content validation failed with ${errors.length} error(s):\n${errors
      .map((e) => `  • ${e}`)
      .join("\n")}`
  );
  process.exit(1);
}

console.log(
  `Content valid: ${seenIds.level.size} level(s), ${seenIds.unit.size} unit(s), ${seenIds.lesson.size} lesson(s), ${seenIds.exercise.size} exercise(s), ${seenIds.reading.size} reading(s), ${seenIds.dialogue.size} dialogue(s), ${seenIds.pronDrill.size} pron drill(s), ${seenIds.falseFriend.size} false friend(s), ${seenIds.writingPrompt.size} writing prompt(s), ${seenIds.speakingScenario.size} speaking scenario(s), ${seenIds.placementTest.size} placement test(s), ${seenIds.finalExam.size} final exam(s).`
);
