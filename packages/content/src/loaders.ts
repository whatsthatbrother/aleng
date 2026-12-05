import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  type CefrLevel,
  type Exercise,
  type LessonData,
  type LevelData,
  type PhraseItem,
  type UnitData,
  type VocabItem,
  lessonSchema,
  levelSchema,
  unitSchema,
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

  return { vocabById, phrasesById, exercisesById };
}
