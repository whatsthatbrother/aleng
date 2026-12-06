import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import {
  getAllDialogues,
  getAllFalseFriends,
  getAllFinalExams,
  getAllGrammarTopics,
  getAllPronDrills,
  getAllReadings,
  getAllSpeakingScenarios,
  getAllWritingPrompts,
  getCourse,
  getPlacementTest,
  getUnitsForLevel,
  type Exercise,
} from "@aleng/content";
import { createDb } from "./client";
import {
  dialogues,
  exercises,
  falseFriends,
  grammarTopics,
  lessons,
  levels,
  pronDrills,
  readings,
  speakingScenarios,
  tests,
  units,
  writingPrompts,
} from "./schema";

function loadLocalEnv(): void {
  if (process.env.DATABASE_URL) return;
  const candidates = [
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../../.env.local"),
    path.resolve(process.cwd(), "../../.env"),
    path.resolve(process.cwd(), "../../apps/web/.env.local"),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const raw = fs.readFileSync(file, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
    if (process.env.DATABASE_URL) break;
  }
}

function splitExercise(ex: Exercise): {
  payload: Record<string, unknown>;
  answer: Record<string, unknown>;
} {
  switch (ex.kind) {
    case "multiple_choice":
    case "listen_select": {
      const { correctIndex, ...rest } = ex;
      return { payload: rest, answer: { correctIndex } };
    }
    case "word_bank":
    case "reorder_sentence": {
      const { acceptedEn, ...rest } = ex;
      return { payload: rest, answer: { acceptedEn } };
    }
    case "fill_blank": {
      const { accepted, ...rest } = ex;
      return { payload: rest, answer: { accepted } };
    }
    case "translate_sq_en": {
      const { acceptedEn, ...rest } = ex;
      return { payload: rest, answer: { acceptedEn } };
    }
    case "translate_en_sq": {
      const { acceptedSq, ...rest } = ex;
      return { payload: rest, answer: { acceptedSq } };
    }
    case "match_pairs": {
      const { pairs, ...rest } = ex;
      return { payload: rest, answer: { pairs } };
    }
  }
}

async function seed() {
  loadLocalEnv();
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL nuk është vendosur. Shto DATABASE_URL në .env ose në mjedis para se të ekzekutosh db:seed."
    );
  }

  const db = createDb(databaseUrl);
  const course = getCourse();

  // 1. Levels, Units, Lessons, Exercises
  const levelRows = course.levels.map((lvl) => ({
    id: `level-${lvl.code.toLowerCase()}`,
    code: lvl.code,
    order: lvl.order,
    titleSq: lvl.titleSq,
    canDoSq: lvl.canDoSq,
  }));

  await db
    .insert(levels)
    .values(levelRows)
    .onConflictDoUpdate({
      target: levels.id,
      set: {
        order: sql`excluded.order`,
        titleSq: sql`excluded.title_sq`,
        canDoSq: sql`excluded.can_do_sq`,
      },
    });

  const unitRows: Array<typeof units.$inferInsert> = [];
  const lessonRows: Array<typeof lessons.$inferInsert> = [];
  const exerciseRows: Array<typeof exercises.$inferInsert> = [];

  for (const lvl of course.levels) {
    const levelId = `level-${lvl.code.toLowerCase()}`;
    const entries = getUnitsForLevel(lvl.code);
    for (const { unit, lessons: unitLessons } of entries) {
      unitRows.push({
        id: unit.id,
        levelId,
        order: unit.order,
        slug: unit.slug,
        theme: unit.theme,
        titleSq: unit.titleSq,
        canDo: unit.canDoSq,
        unlockRule: unit.unlockRule,
      });

      for (const lesson of unitLessons) {
        lessonRows.push({
          id: lesson.id,
          unitId: unit.id,
          order: lesson.order,
          type: lesson.type,
          estMinutes: lesson.estMinutes,
          xp: lesson.xp,
        });

        lesson.exercises.forEach((ex, idx) => {
          const { payload, answer } = splitExercise(ex);
          exerciseRows.push({
            id: ex.id,
            lessonId: lesson.id,
            order: idx + 1,
            kind: ex.kind,
            payload,
            answer,
            errorTags: ex.errorTags ?? [],
          });
        });
      }
    }
  }

  for (let i = 0; i < unitRows.length; i += 50) {
    await db
      .insert(units)
      .values(unitRows.slice(i, i + 50))
      .onConflictDoUpdate({
        target: units.id,
        set: {
          levelId: sql`excluded.level_id`,
          order: sql`excluded.order`,
          slug: sql`excluded.slug`,
          theme: sql`excluded.theme`,
          titleSq: sql`excluded.title_sq`,
          canDo: sql`excluded.can_do`,
          unlockRule: sql`excluded.unlock_rule`,
        },
      });
  }

  for (let i = 0; i < lessonRows.length; i += 100) {
    await db
      .insert(lessons)
      .values(lessonRows.slice(i, i + 100))
      .onConflictDoUpdate({
        target: lessons.id,
        set: {
          unitId: sql`excluded.unit_id`,
          order: sql`excluded.order`,
          type: sql`excluded.type`,
          estMinutes: sql`excluded.est_minutes`,
          xp: sql`excluded.xp`,
        },
      });
  }

  for (let i = 0; i < exerciseRows.length; i += 200) {
    await db
      .insert(exercises)
      .values(exerciseRows.slice(i, i + 200))
      .onConflictDoUpdate({
        target: exercises.id,
        set: {
          lessonId: sql`excluded.lesson_id`,
          order: sql`excluded.order`,
          kind: sql`excluded.kind`,
          payload: sql`excluded.payload`,
          answer: sql`excluded.answer`,
          errorTags: sql`excluded.error_tags`,
        },
      });
  }

  // 2. Tests (placement + 6 final exams)
  const placement = getPlacementTest();
  const examList = getAllFinalExams();
  const testRows: Array<typeof tests.$inferInsert> = [
    {
      id: placement.id,
      kind: "placement",
      cefr: "A1",
      config: { xp: placement.xp, titleSq: placement.titleSq },
    },
    ...examList.map((exam) => ({
      id: exam.id,
      kind: "level_exam" as const,
      cefr: exam.cefr,
      config: {
        xp: exam.xp,
        passingScore: exam.passingScore,
        durationMinutes: exam.durationMinutes,
        titleSq: exam.titleSq,
      },
    })),
  ];

  await db
    .insert(tests)
    .values(testRows)
    .onConflictDoUpdate({
      target: tests.id,
      set: {
        kind: sql`excluded.kind`,
        cefr: sql`excluded.cefr`,
        config: sql`excluded.config`,
      },
    });

  // 3. Practice Modules, False Friends & Grammar Topics
  const pronRows: Array<typeof pronDrills.$inferInsert> = getAllPronDrills().map(
    (p) => ({
      id: p.id,
      phoneme: p.phoneme,
      minimalPairs: p.minimalPairs,
      words: p.words.map((w) => w.word),
      sentences: p.sentences.map((s) => s.textEn),
    })
  );
  if (pronRows.length > 0) {
    await db
      .insert(pronDrills)
      .values(pronRows)
      .onConflictDoUpdate({
        target: pronDrills.id,
        set: {
          phoneme: sql`excluded.phoneme`,
          minimalPairs: sql`excluded.minimal_pairs`,
          words: sql`excluded.words`,
          sentences: sql`excluded.sentences`,
        },
      });
  }

  const speakingRows: Array<typeof speakingScenarios.$inferInsert> =
    getAllSpeakingScenarios().map((s) => ({
      id: s.id,
      cefr: s.cefr,
      setting: s.settingSq,
      aiPersona: s.aiPersonaName,
      goals: s.goalsSq,
      targetPhrases: s.targetPhrases,
    }));
  if (speakingRows.length > 0) {
    await db
      .insert(speakingScenarios)
      .values(speakingRows)
      .onConflictDoUpdate({
        target: speakingScenarios.id,
        set: {
          cefr: sql`excluded.cefr`,
          setting: sql`excluded.setting`,
          aiPersona: sql`excluded.ai_persona`,
          goals: sql`excluded.goals`,
          targetPhrases: sql`excluded.target_phrases`,
        },
      });
  }

  const writingRows: Array<typeof writingPrompts.$inferInsert> =
    getAllWritingPrompts().map((w) => ({
      id: w.id,
      cefr: w.cefr,
      genre: w.genre,
      instructionsSq: w.instructionsSq,
      rubric: {
        minWords: w.minWords,
        requiredKeywords: w.requiredKeywords,
        xp: w.xp,
      },
    }));
  if (writingRows.length > 0) {
    await db
      .insert(writingPrompts)
      .values(writingRows)
      .onConflictDoUpdate({
        target: writingPrompts.id,
        set: {
          cefr: sql`excluded.cefr`,
          genre: sql`excluded.genre`,
          instructionsSq: sql`excluded.instructions_sq`,
          rubric: sql`excluded.rubric`,
        },
      });
  }

  const dialogueRows: Array<typeof dialogues.$inferInsert> = getAllDialogues().map(
    (d) => ({
      id: d.id,
      cefr: d.cefr,
      title: d.titleSq,
      speakers: d.speakers.map((sp) => ({
        id: sp.id,
        name: sp.name,
        voice: sp.roleSq,
      })),
      transcript: d.transcript,
      quiz: d.quiz,
    })
  );
  if (dialogueRows.length > 0) {
    await db
      .insert(dialogues)
      .values(dialogueRows)
      .onConflictDoUpdate({
        target: dialogues.id,
        set: {
          cefr: sql`excluded.cefr`,
          title: sql`excluded.title`,
          speakers: sql`excluded.speakers`,
          transcript: sql`excluded.transcript`,
          quiz: sql`excluded.quiz`,
        },
      });
  }

  const readingRows: Array<typeof readings.$inferInsert> = getAllReadings().map(
    (r) => ({
      id: r.id,
      cefr: r.cefr,
      genre: r.genre,
      title: r.titleSq,
      body: r.paragraphs,
      glossary: Object.fromEntries(r.glossary.map((g) => [g.word, g.meaningSq])),
      quiz: r.quiz,
    })
  );
  if (readingRows.length > 0) {
    await db
      .insert(readings)
      .values(readingRows)
      .onConflictDoUpdate({
        target: readings.id,
        set: {
          cefr: sql`excluded.cefr`,
          genre: sql`excluded.genre`,
          title: sql`excluded.title`,
          body: sql`excluded.body`,
          glossary: sql`excluded.glossary`,
          quiz: sql`excluded.quiz`,
        },
      });
  }

  const ffRows: Array<typeof falseFriends.$inferInsert> =
    getAllFalseFriends().map((ff) => ({
      id: ff.id,
      en: ff.en,
      sqLooksLike: ff.sqLooksLike,
      realMeaningSq: ff.realMeaningSq,
      example: ff.exampleEn,
    }));
  if (ffRows.length > 0) {
    await db
      .insert(falseFriends)
      .values(ffRows)
      .onConflictDoUpdate({
        target: falseFriends.id,
        set: {
          en: sql`excluded.en`,
          sqLooksLike: sql`excluded.sq_looks_like`,
          realMeaningSq: sql`excluded.real_meaning_sq`,
          example: sql`excluded.example`,
        },
      });
  }

  const grammarRows: Array<typeof grammarTopics.$inferInsert> =
    getAllGrammarTopics().map((g) => ({
      id: g.topic.id,
      slug: g.topic.slug,
      cefr: g.topic.cefr,
      explanationMdxSq: g.topic.explanationSq,
      albanianContrastMdx: g.topic.albanianContrastSq,
      commonErrors: g.topic.commonErrors,
    }));
  if (grammarRows.length > 0) {
    await db
      .insert(grammarTopics)
      .values(grammarRows)
      .onConflictDoUpdate({
        target: grammarTopics.id,
        set: {
          slug: sql`excluded.slug`,
          cefr: sql`excluded.cefr`,
          explanationMdxSq: sql`excluded.explanation_mdx_sq`,
          albanianContrastMdx: sql`excluded.albanian_contrast_mdx`,
          commonErrors: sql`excluded.common_errors`,
        },
      });
  }

  console.log("Seed completed successfully:", {
    levels: levelRows.length,
    units: unitRows.length,
    lessons: lessonRows.length,
    exercises: exerciseRows.length,
    tests: testRows.length,
    pronDrills: pronRows.length,
    speakingScenarios: speakingRows.length,
    writingPrompts: writingRows.length,
    dialogues: dialogueRows.length,
    readings: readingRows.length,
    falseFriends: ffRows.length,
    grammarTopics: grammarRows.length,
  });
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
