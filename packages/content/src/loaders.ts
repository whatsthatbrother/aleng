import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  type CefrLevel,
  type DialogueData,
  type Exercise,
  type FalseFriendData,
  type FinalExamData,
  type GrammarTopic,
  type LessonData,
  type LevelData,
  type PhraseItem,
  type PlacementTestData,
  type PronDrillData,
  type ReadingData,
  type SpeakingScenarioData,
  type UnitData,
  type VocabItem,
  type WritingPromptData,
  dialogueSchema,
  falseFriendSchema,
  finalExamSchema,
  lessonSchema,
  levelSchema,
  placementTestSchema,
  pronDrillSchema,
  readingSchema,
  speakingScenarioSchema,
  unitSchema,
  writingPromptSchema,
} from "./schemas";

function resolveCourseRoot(): string {
  const candidates = [
    path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../courses/en-for-sq"
    ),
    path.resolve(process.cwd(), "packages/content/courses/en-for-sq"),
    path.resolve(process.cwd(), "../../packages/content/courses/en-for-sq"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `Could not locate courses/en-for-sq directory. Checked:\n${candidates.join("\n")}`
  );
}

function readJson(filePath: string): unknown {
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as unknown;
}

export interface CourseOverview {
  courseId: string;
  titleSq: string;
  levels: LevelData[];
}

export function getCourseRoot(): string {
  return resolveCourseRoot();
}

export function getCourse(): CourseOverview {
  const root = resolveCourseRoot();
  const entries = fs.readdirSync(root, { withFileTypes: true });
  const levels: LevelData[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const levelFile = path.join(root, entry.name, "level.json");
    if (!fs.existsSync(levelFile)) continue;
    levels.push(levelSchema.parse(readJson(levelFile)));
  }

  levels.sort((a, b) => a.order - b.order);

  return {
    courseId: "en-for-sq",
    titleSq: "Anglisht për shqipfolës (A1 → C2)",
    levels,
  };
}

export function getLevel(code: CefrLevel): LevelData {
  const root = resolveCourseRoot();
  const levelFile = path.join(root, code, "level.json");
  if (!fs.existsSync(levelFile)) {
    throw new Error(`Level "${code}" not found at ${levelFile}`);
  }
  return levelSchema.parse(readJson(levelFile));
}

export function getUnit(slug: string): UnitData {
  const root = resolveCourseRoot();
  const levelDirs = fs.readdirSync(root, { withFileTypes: true });

  for (const dir of levelDirs) {
    if (!dir.isDirectory()) continue;
    const unitFile = path.join(root, dir.name, slug, "unit.json");
    if (fs.existsSync(unitFile)) {
      return unitSchema.parse(readJson(unitFile));
    }
  }

  throw new Error(`Unit "${slug}" not found under ${root}`);
}

export function getLessonsForUnit(slug: string): LessonData[] {
  const root = resolveCourseRoot();
  const levelDirs = fs.readdirSync(root, { withFileTypes: true });

  for (const dir of levelDirs) {
    if (!dir.isDirectory()) continue;
    const lessonsDir = path.join(root, dir.name, slug, "lessons");
    if (!fs.existsSync(lessonsDir)) continue;

    const files = fs
      .readdirSync(lessonsDir)
      .filter((file) => file.endsWith(".json"))
      .sort();

    return files
      .map((file) => lessonSchema.parse(readJson(path.join(lessonsDir, file))))
      .sort((a, b) => a.order - b.order);
  }

  throw new Error(`Lessons directory for unit "${slug}" not found`);
}

export function getLesson(id: string): LessonData {
  const root = resolveCourseRoot();
  const levelDirs = fs.readdirSync(root, { withFileTypes: true });

  for (const levelDir of levelDirs) {
    if (!levelDir.isDirectory()) continue;
    const levelPath = path.join(root, levelDir.name);
    const unitDirs = fs.readdirSync(levelPath, { withFileTypes: true });

    for (const unitDir of unitDirs) {
      if (!unitDir.isDirectory()) continue;
      const lessonsDir = path.join(levelPath, unitDir.name, "lessons");
      if (!fs.existsSync(lessonsDir)) continue;

      for (const file of fs.readdirSync(lessonsDir)) {
        if (!file.endsWith(".json")) continue;
        const lesson = lessonSchema.parse(
          readJson(path.join(lessonsDir, file))
        );
        if (lesson.id === id) {
          return lesson;
        }
      }
    }
  }

  throw new Error(`Lesson "${id}" not found`);
}

export interface ExerciseCatalogEntry {
  lessonId: string;
  lessonTitleSq: string;
  exercise: Exercise;
}

export interface SrsCatalog {
  vocabById: Record<string, VocabItem>;
  phrasesById: Record<string, PhraseItem>;
  exercisesById: Record<string, ExerciseCatalogEntry>;
}

export interface UnitWithLessons {
  unit: UnitData;
  lessons: LessonData[];
}

export function getUnitsForLevel(code: CefrLevel): UnitWithLessons[] {
  const level = getLevel(code);
  return level.units
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((u) => ({
      unit: getUnit(u.slug),
      lessons: getLessonsForUnit(u.slug),
    }));
}

export function getAllLessons(): LessonData[] {
  const root = resolveCourseRoot();
  const levelDirs = fs.readdirSync(root, { withFileTypes: true });
  const lessons: LessonData[] = [];

  for (const levelDir of levelDirs) {
    if (!levelDir.isDirectory()) continue;
    const levelPath = path.join(root, levelDir.name);
    const unitDirs = fs.readdirSync(levelPath, { withFileTypes: true });

    for (const unitDir of unitDirs) {
      if (!unitDir.isDirectory()) continue;
      const lessonsDir = path.join(levelPath, unitDir.name, "lessons");
      if (!fs.existsSync(lessonsDir)) continue;

      for (const file of fs.readdirSync(lessonsDir).sort()) {
        if (!file.endsWith(".json")) continue;
        lessons.push(lessonSchema.parse(readJson(path.join(lessonsDir, file))));
      }
    }
  }

  return lessons;
}

export function getSrsCatalog(): SrsCatalog {
  const lessons = getAllLessons();
  const readings = getAllReadings();
  const vocabById: Record<string, VocabItem> = {};
  const phrasesById: Record<string, PhraseItem> = {};
  const exercisesById: Record<string, ExerciseCatalogEntry> = {};

  for (const lesson of lessons) {
    for (const vocab of lesson.vocabItems ?? []) {
      vocabById[vocab.id] = vocab;
    }
    for (const phrase of lesson.phrases ?? []) {
      phrasesById[phrase.id] = phrase;
    }
    for (const exercise of lesson.exercises) {
      exercisesById[exercise.id] = {
        lessonId: lesson.id,
        lessonTitleSq: lesson.titleSq,
        exercise,
      };
    }
  }

  for (const reading of readings) {
    for (const entry of reading.glossary) {
      if (!vocabById[entry.id]) {
        vocabById[entry.id] = {
          id: entry.id,
          lemma: entry.word,
          pos: "phrase",
          ipaUs: entry.ipaUs,
          ipaUk: entry.ipaUk,
          cefr: reading.cefr,
          senses: [
            {
              meaningSq: entry.meaningSq,
              exampleEn: entry.exampleEn,
              exampleSq: entry.exampleSq,
              collocations: [],
            },
          ],
        };
      }
    }
  }

  return { vocabById, phrasesById, exercisesById };
}

function readPracticeCollection<T>(
  subDir: string,
  parser: { parse: (val: unknown) => T }
): T[] {
  const root = resolveCourseRoot();
  const levelDirs = fs.readdirSync(root, { withFileTypes: true });
  const results: T[] = [];

  for (const levelDir of levelDirs) {
    if (!levelDir.isDirectory()) continue;
    const dirPath = path.join(root, levelDir.name, "practice", subDir);
    if (!fs.existsSync(dirPath)) continue;

    for (const file of fs.readdirSync(dirPath).sort()) {
      if (!file.endsWith(".json")) continue;
      results.push(parser.parse(readJson(path.join(dirPath, file))));
    }
  }

  return results;
}

export function getAllReadings(): ReadingData[] {
  return readPracticeCollection("readings", readingSchema);
}

export function getReading(id: string): ReadingData {
  const item = getAllReadings().find((r) => r.id === id);
  if (!item) {
    throw new Error(`Reading "${id}" not found`);
  }
  return item;
}

export function getAllDialogues(): DialogueData[] {
  return readPracticeCollection("dialogues", dialogueSchema);
}

export function getDialogue(id: string): DialogueData {
  const item = getAllDialogues().find((d) => d.id === id);
  if (!item) {
    throw new Error(`Dialogue "${id}" not found`);
  }
  return item;
}

export function getAllPronDrills(): PronDrillData[] {
  return readPracticeCollection("pron-drills", pronDrillSchema);
}

export function getPronDrill(id: string): PronDrillData {
  const item = getAllPronDrills().find((p) => p.id === id);
  if (!item) {
    throw new Error(`PronDrill "${id}" not found`);
  }
  return item;
}

export function getAllFalseFriends(): FalseFriendData[] {
  const root = resolveCourseRoot();
  const levelDirs = fs.readdirSync(root, { withFileTypes: true });
  const results: FalseFriendData[] = [];

  for (const levelDir of levelDirs) {
    if (!levelDir.isDirectory()) continue;
    const filePath = path.join(root, levelDir.name, "practice", "false-friends.json");
    if (!fs.existsSync(filePath)) continue;
    const raw = readJson(filePath);
    if (Array.isArray(raw)) {
      for (const item of raw) {
        results.push(falseFriendSchema.parse(item));
      }
    }
  }

  return results;
}

export interface GrammarTopicEntry {
  unitOrder: number;
  unitTitleSq: string;
  topic: GrammarTopic;
}

export function getAllGrammarTopics(): GrammarTopicEntry[] {
  const course = getCourse();
  const topics: GrammarTopicEntry[] = [];

  for (const level of course.levels) {
    for (const unitSummary of level.units.slice().sort((a, b) => a.order - b.order)) {
      const lessons = getLessonsForUnit(unitSummary.slug);
      for (const lesson of lessons) {
        if (lesson.grammarTopic) {
          topics.push({
            unitOrder: unitSummary.order,
            unitTitleSq: unitSummary.titleSq,
            topic: lesson.grammarTopic,
          });
        }
      }
    }
  }

  return topics;
}

export function getAllWritingPrompts(): WritingPromptData[] {
  return readPracticeCollection("writing", writingPromptSchema);
}

export function getWritingPrompt(id: string): WritingPromptData {
  const item = getAllWritingPrompts().find((w) => w.id === id);
  if (!item) {
    throw new Error(`WritingPrompt "${id}" not found`);
  }
  return item;
}

export function getAllSpeakingScenarios(): SpeakingScenarioData[] {
  return readPracticeCollection("speaking", speakingScenarioSchema);
}

export function getSpeakingScenario(id: string): SpeakingScenarioData {
  const item = getAllSpeakingScenarios().find((s) => s.id === id);
  if (!item) {
    throw new Error(`SpeakingScenario "${id}" not found`);
  }
  return item;
}

export function getPlacementTest(): PlacementTestData {
  const root = resolveCourseRoot();
  const filePath = path.join(root, "A1", "practice", "placement-test.json");
  if (!fs.existsSync(filePath)) {
    throw new Error(`Placement test not found at ${filePath}`);
  }
  return placementTestSchema.parse(readJson(filePath));
}

const CEFR_SEQUENCE: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export function getAllFinalExams(): FinalExamData[] {
  const root = resolveCourseRoot();
  const exams: FinalExamData[] = [];

  for (const code of CEFR_SEQUENCE) {
    const filePath = path.join(root, code, "practice", "final-exam.json");
    if (!fs.existsSync(filePath)) continue;
    exams.push(finalExamSchema.parse(readJson(filePath)));
  }

  return exams;
}

export function getFinalExam(cefrOrId: string): FinalExamData | null {
  const needle = cefrOrId.toLowerCase();
  const match = getAllFinalExams().find(
    (e) => e.cefr.toLowerCase() === needle || e.id.toLowerCase() === needle
  );
  return match ?? null;
}
