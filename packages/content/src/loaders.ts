import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  type CefrLevel,
  type LessonData,
  type LevelData,
  type UnitData,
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
