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
} from "../src/index";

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

const courseRoot = getCourseRoot();
const levelDirs = fs
  .readdirSync(courseRoot, { withFileTypes: true })
  .filter((d) => d.isDirectory());

if (levelDirs.length === 0) {
  errors.push(`No level directories found in ${courseRoot}`);
}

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

  const unitDirs = fs
    .readdirSync(levelPath, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "practice");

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
      .filter((f) => f.endsWith(".json"));
    const loadedLessonIds = new Set<string>();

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
      }
      for (const phrase of lesson.phrases ?? []) {
        recordUnique("phrase", phrase.id, lessonPath);
      }
      if (lesson.grammarTopic) {
        recordUnique("grammar", lesson.grammarTopic.id, lessonPath);
      }

      for (const ex of lesson.exercises) {
        recordUnique("exercise", ex.id, lessonPath);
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
    }

    for (const declaredLessonId of unit.lessonIds) {
      if (!loadedLessonIds.has(declaredLessonId)) {
        errors.push(
          `Unit "${unit.id}" declares lessonId "${declaredLessonId}" which was not found in ${lessonsDir}`
        );
      }
    }
  }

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
          let totalDominantLongest = 0;
          let totalStrictLongest = 0;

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
            const corrLen = lens[q.correctIndex] ?? 0;
            const otherMax = Math.max(...lens.filter((_, i) => i !== q.correctIndex));
            if (corrLen === maxLen) {
              totalStrictLongest += 1;
              skillStrictLongest[q.skill] += 1;
              if (corrLen > otherMax * 1.2) {
                totalDominantLongest += 1;
                skillDominantLongest[q.skill] += 1;
              }
            }

            skillCounts[q.skill] += 1;
          }

          for (const [pid, cnt] of passageQuestionCounts) {
            if (cnt < 5) {
              errors.push(`Final exam "${exam.id}" passage "${pid}" has only ${cnt} reading questions (expected >= 5)`);
            }
          }

          const totalDomPct = totalDominantLongest / Math.max(1, exam.questions.length);
          const totalStrictPct = totalStrictLongest / Math.max(1, exam.questions.length);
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
          for (const sk of ["vocab", "grammar", "reading", "listening"] as const) {
            const minReq = exam.minPerSkill[sk];
            if (skillCounts[sk] < minReq) {
              errors.push(
                `Final exam "${exam.id}" expected at least ${minReq} "${sk}" questions, got ${skillCounts[sk]}`
              );
            }
            const skDomPct = skillDominantLongest[sk] / Math.max(1, skillCounts[sk]);
            const skStrictPct = skillStrictLongest[sk] / Math.max(1, skillCounts[sk]);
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
          }
        }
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
