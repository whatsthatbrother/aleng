import fs from "node:fs";
import path from "node:path";
import {
  getCourseRoot,
  lessonSchema,
  levelSchema,
  unitSchema,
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
    .filter((d) => d.isDirectory());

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
        if (
          (ex.kind === "multiple_choice" || ex.kind === "listen_select") &&
          ex.correctIndex >= ex.options.length
        ) {
          errors.push(
            `Exercise "${ex.id}" in ${lessonPath} has correctIndex ${ex.correctIndex} >= options.length (${ex.options.length})`
          );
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
  `Content valid: ${seenIds.level.size} level(s), ${seenIds.unit.size} unit(s), ${seenIds.lesson.size} lesson(s), ${seenIds.exercise.size} exercise(s).`
);
