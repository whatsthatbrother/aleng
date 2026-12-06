import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  type CefrLevel,
  type CuratedResource,
  type DialogueData,
  type DictationItem,
  type Exercise,
  type FalseFriendData,
  type FinalExamData,
  type GradedArticle,
  type GrammarTopic,
  type IdiomEntry,
  type IntlExamSet,
  type IrregularVerbEntry,
  type LessonData,
  type LevelData,
  type LibraryVocabEntry,
  type NumberListeningItem,
  type PhraseItem,
  type PhrasalVerbEntry,
  type PlacementTestData,
  type PronDrillData,
  type ReadingData,
  type ShadowingClip,
  type SpeakingScenarioData,
  type StudyGuideEntry,
  type TechJargonEntry,
  type UnitData,
  type VocabItem,
  type WritingPromptData,
  curatedResourceSchema,
  dialogueSchema,
  dictationItemSchema,
  falseFriendSchema,
  finalExamSchema,
  gradedArticleSchema,
  idiomEntrySchema,
  intlExamSetSchema,
  irregularVerbEntrySchema,
  lessonSchema,
  levelSchema,
  libraryVocabEntrySchema,
  numberListeningItemSchema,
  phrasalVerbEntrySchema,
  placementTestSchema,
  pronDrillSchema,
  readingSchema,
  shadowingClipSchema,
  speakingScenarioSchema,
  studyGuideSchema,
  techJargonEntrySchema,
  unitSchema,
  writingPromptSchema,
} from "./schemas";

let cachedCourseRoot: string | null = null;
let cachedLibraryRoot: string | null = null;
let cachedCourse: CourseOverview | null = null;
const cachedLevels = new Map<CefrLevel, LevelData>();
const cachedUnits = new Map<string, UnitData>();
const cachedLessonsByUnit = new Map<string, LessonData[]>();
const cachedUnitsForLevel = new Map<CefrLevel, UnitWithLessons[]>();
let cachedAllLessons: LessonData[] | null = null;
let cachedLessonById: Map<string, LessonData> | null = null;
let cachedSrsCatalog: SrsCatalog | null = null;
let cachedReadings: ReadingData[] | null = null;
let cachedDialogues: DialogueData[] | null = null;
let cachedPronDrills: PronDrillData[] | null = null;
let cachedFalseFriends: FalseFriendData[] | null = null;
let cachedGrammarTopics: GrammarTopicEntry[] | null = null;
let cachedWritingPrompts: WritingPromptData[] | null = null;
let cachedSpeakingScenarios: SpeakingScenarioData[] | null = null;
let cachedPlacementTest: PlacementTestData | null = null;
let cachedFinalExams: FinalExamData[] | null = null;
let cachedLibraryVocab: LibraryVocabEntry[] | null = null;
let cachedIrregularVerbs: IrregularVerbEntry[] | null = null;
let cachedPhrasalVerbs: PhrasalVerbEntry[] | null = null;
let cachedIdioms: IdiomEntry[] | null = null;
let cachedTechJargon: TechJargonEntry[] | null = null;
let cachedCuratedResources: CuratedResource[] | null = null;
let cachedStudyGuides: StudyGuideEntry[] | null = null;
let cachedDictations: DictationItem[] | null = null;
let cachedNumberListening: NumberListeningItem[] | null = null;
let cachedShadowingClips: ShadowingClip[] | null = null;
let cachedGradedArticles: GradedArticle[] | null = null;
let cachedIntlExamSets: IntlExamSet[] | null = null;

export function clearContentCache(): void {
  cachedCourseRoot = null;
  cachedLibraryRoot = null;
  cachedCourse = null;
  cachedLevels.clear();
  cachedUnits.clear();
  cachedLessonsByUnit.clear();
  cachedUnitsForLevel.clear();
  cachedAllLessons = null;
  cachedLessonById = null;
  cachedSrsCatalog = null;
  cachedReadings = null;
  cachedDialogues = null;
  cachedPronDrills = null;
  cachedFalseFriends = null;
  cachedGrammarTopics = null;
  cachedWritingPrompts = null;
  cachedSpeakingScenarios = null;
  cachedPlacementTest = null;
  cachedFinalExams = null;
  cachedLibraryVocab = null;
  cachedIrregularVerbs = null;
  cachedPhrasalVerbs = null;
  cachedIdioms = null;
  cachedTechJargon = null;
  cachedCuratedResources = null;
  cachedStudyGuides = null;
  cachedDictations = null;
  cachedNumberListening = null;
  cachedShadowingClips = null;
  cachedGradedArticles = null;
  cachedIntlExamSets = null;
}

function resolveLibraryRoot(): string | null {
  if (cachedLibraryRoot) {
    return cachedLibraryRoot;
  }

  const candidates = [
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../library"),
    path.resolve(process.cwd(), "packages/content/library"),
    path.resolve(process.cwd(), "../../packages/content/library"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      cachedLibraryRoot = candidate;
      return candidate;
    }
  }

  return null;
}

function resolveCourseRoot(): string {
  if (cachedCourseRoot) {
    return cachedCourseRoot;
  }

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
      cachedCourseRoot = candidate;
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
  if (cachedCourse) {
    return cachedCourse;
  }

  const root = resolveCourseRoot();
  const entries = fs.readdirSync(root, { withFileTypes: true });
  const levels: LevelData[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const levelFile = path.join(root, entry.name, "level.json");
    if (!fs.existsSync(levelFile)) continue;
    const parsed = levelSchema.parse(readJson(levelFile));
    cachedLevels.set(parsed.code, parsed);
    levels.push(parsed);
  }

  levels.sort((a, b) => a.order - b.order);

  cachedCourse = {
    courseId: "en-for-sq",
    titleSq: "Anglisht për shqipfolës (A1 → C2)",
    levels,
  };
  return cachedCourse;
}

export function getLevel(code: CefrLevel): LevelData {
  const hit = cachedLevels.get(code);
  if (hit) {
    return hit;
  }

  const root = resolveCourseRoot();
  const levelFile = path.join(root, code, "level.json");
  if (!fs.existsSync(levelFile)) {
    throw new Error(`Level "${code}" not found at ${levelFile}`);
  }
  const parsed = levelSchema.parse(readJson(levelFile));
  cachedLevels.set(code, parsed);
  return parsed;
}

export function getUnit(slug: string): UnitData {
  const hit = cachedUnits.get(slug);
  if (hit) {
    return hit;
  }

  const root = resolveCourseRoot();
  const levelDirs = fs.readdirSync(root, { withFileTypes: true });

  for (const dir of levelDirs) {
    if (!dir.isDirectory()) continue;
    const unitFile = path.join(root, dir.name, slug, "unit.json");
    if (fs.existsSync(unitFile)) {
      const parsed = unitSchema.parse(readJson(unitFile));
      cachedUnits.set(slug, parsed);
      return parsed;
    }
  }

  throw new Error(`Unit "${slug}" not found under ${root}`);
}

export function getLessonsForUnit(slug: string): LessonData[] {
  const hit = cachedLessonsByUnit.get(slug);
  if (hit) {
    return hit;
  }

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

    const parsed = files
      .map((file) => lessonSchema.parse(readJson(path.join(lessonsDir, file))))
      .sort((a, b) => a.order - b.order);

    cachedLessonsByUnit.set(slug, parsed);
    return parsed;
  }

  throw new Error(`Lessons directory for unit "${slug}" not found`);
}

export function getLesson(id: string): LessonData {
  if (!cachedLessonById) {
    const all = getAllLessons();
    const map = new Map<string, LessonData>();
    for (const lesson of all) {
      map.set(lesson.id, lesson);
    }
    cachedLessonById = map;
  }

  const lesson = cachedLessonById.get(id);
  if (!lesson) {
    throw new Error(`Lesson "${id}" not found`);
  }
  return lesson;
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
  const hit = cachedUnitsForLevel.get(code);
  if (hit) {
    return hit;
  }

  const level = getLevel(code);
  const res = level.units
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((u) => ({
      unit: getUnit(u.slug),
      lessons: getLessonsForUnit(u.slug),
    }));

  cachedUnitsForLevel.set(code, res);
  return res;
}

export function getAllLessons(): LessonData[] {
  if (cachedAllLessons) {
    return cachedAllLessons;
  }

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

  cachedAllLessons = lessons;
  return lessons;
}

export function getSrsCatalog(): SrsCatalog {
  if (cachedSrsCatalog) {
    return cachedSrsCatalog;
  }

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

  for (const lv of getLibraryVocab()) {
    if (!vocabById[lv.id]) {
      vocabById[lv.id] = {
        id: lv.id,
        lemma: lv.lemma,
        pos: lv.pos,
        ipaUs: lv.ipaUs,
        ipaUk: lv.ipaUk,
        cefr: lv.cefr,
        senses: [
          {
            meaningSq: lv.meaningSq,
            exampleEn: lv.exampleEn,
            exampleSq: lv.exampleSq,
            collocations: [],
          },
        ],
      };
    }
  }

  for (const iv of getIrregularVerbs()) {
    if (!vocabById[iv.id]) {
      vocabById[iv.id] = {
        id: iv.id,
        lemma: `${iv.base} — ${iv.past} — ${iv.participle}`,
        pos: "verb",
        ipaUs: iv.ipaBase,
        ipaUk: iv.ipaPast,
        cefr: iv.cefr,
        senses: [
          {
            meaningSq: iv.meaningSq,
            exampleEn: iv.exampleEn,
            exampleSq: iv.exampleSq,
            collocations: [],
          },
        ],
      };
    }
  }

  for (const pv of getPhrasalVerbs()) {
    if (!phrasesById[pv.id]) {
      phrasesById[pv.id] = {
        id: pv.id,
        textEn: pv.textEn,
        meaningSq: pv.meaningSq,
        register: "neutral",
        contextSq:
          pv.noteSq ??
          (pv.separable
            ? "Phrasal verb i ndashëm"
            : "Phrasal verb i pandashëm"),
        exampleEn: pv.exampleEn,
        exampleSq: pv.exampleSq,
        cefr: pv.cefr,
      };
    }
  }

  for (const idm of getIdioms()) {
    if (!phrasesById[idm.id]) {
      phrasesById[idm.id] = {
        id: idm.id,
        textEn: idm.textEn,
        meaningSq: idm.meaningSq,
        register: idm.register,
        contextSq: idm.albanianEquivalentSq ?? "Idiomë / shprehje native",
        exampleEn: idm.exampleEn,
        exampleSq: idm.exampleSq,
        cefr: idm.cefr,
      };
    }
  }

  for (const tj of getTechJargon()) {
    if (!vocabById[tj.id]) {
      vocabById[tj.id] = {
        id: tj.id,
        lemma: tj.term,
        pos: tj.term.includes(" ") ? "phrase" : "noun",
        ipaUs: tj.ipaUs,
        ipaUk: tj.ipaUk,
        cefr: tj.cefr,
        senses: [
          {
            meaningSq: `${tj.meaningSq} — Gabim i shpeshtë: ${tj.commonMistakeSq}`,
            exampleEn: tj.exampleEn,
            exampleSq: tj.exampleSq,
            collocations: [],
          },
        ],
      };
    }
  }

  // Sentence Mining: index reading paragraphs, dialogue lines, dictations, and shadowing lines
  for (const reading of readings) {
    reading.paragraphs.forEach((p, idx) => {
      const id = `sm-read-${reading.id}-${idx}`;
      if (!phrasesById[id]) {
        phrasesById[id] = {
          id,
          textEn: p.textEn,
          meaningSq: p.translationSq,
          register: "neutral",
          contextSq: `Sentence Mining · Lexim: ${reading.titleSq}`,
          exampleEn: p.textEn,
          exampleSq: p.translationSq,
          cefr: reading.cefr,
        };
      }
    });
  }

  for (const dlg of getAllDialogues()) {
    for (const line of dlg.transcript) {
      const id = `sm-dlg-${dlg.id}-${line.id}`;
      if (!phrasesById[id]) {
        phrasesById[id] = {
          id,
          textEn: line.textEn,
          meaningSq: line.translationSq,
          register: "neutral",
          contextSq: `Sentence Mining · Dëgjim: ${dlg.titleSq}`,
          exampleEn: line.textEn,
          exampleSq: line.translationSq,
          cefr: dlg.cefr,
        };
      }
    }
  }

  for (const d of getDictations()) {
    const id = `sm-dict-${d.id}`;
    if (!phrasesById[id]) {
      phrasesById[id] = {
        id,
        textEn: d.sentenceEn,
        meaningSq: d.translationSq,
        register: "neutral",
        contextSq: `Sentence Mining · Diktat (${d.topicSq})`,
        exampleEn: d.sentenceEn,
        exampleSq: d.translationSq,
        cefr: d.cefr,
      };
    }
  }

  for (const clip of getShadowingClips()) {
    for (const line of clip.lines) {
      const id = `sm-shd-${clip.id}-${line.id}`;
      if (!phrasesById[id]) {
        phrasesById[id] = {
          id,
          textEn: line.textEn,
          meaningSq: line.translationSq,
          register: "neutral",
          contextSq: `Sentence Mining · Shadowing: ${clip.titleSq}`,
          exampleEn: line.textEn,
          exampleSq: line.translationSq,
          cefr: clip.cefr,
        };
      }
    }
  }

  const gradedCefrMap: Record<"L1" | "L2" | "L3", CefrLevel> = {
    L1: "A2",
    L2: "B2",
    L3: "C1",
  };
  for (const article of getGradedArticles()) {
    for (const lvlKey of ["L1", "L2", "L3"] as const) {
      const lvlBlock = article.levels[lvlKey];
      lvlBlock.paragraphs.forEach((p, idx) => {
        const id = `sm-ga-${article.id}-${lvlKey}-${idx}`;
        if (!phrasesById[id]) {
          phrasesById[id] = {
            id,
            textEn: p.textEn,
            meaningSq: p.translationSq,
            register: "neutral",
            contextSq: `Sentence Mining · Artikull (${lvlBlock.cefrLabel}): ${article.titleSq}`,
            exampleEn: p.textEn,
            exampleSq: p.translationSq,
            cefr: gradedCefrMap[lvlKey],
          };
        }
      });
    }
  }

  cachedSrsCatalog = { vocabById, phrasesById, exercisesById };
  return cachedSrsCatalog;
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
  if (!cachedReadings) {
    cachedReadings = readPracticeCollection("readings", readingSchema);
  }
  return cachedReadings;
}

export function getReading(id: string): ReadingData {
  const item = getAllReadings().find((r) => r.id === id);
  if (!item) {
    throw new Error(`Reading "${id}" not found`);
  }
  return item;
}

export function getAllDialogues(): DialogueData[] {
  if (!cachedDialogues) {
    cachedDialogues = readPracticeCollection("dialogues", dialogueSchema);
  }
  return cachedDialogues;
}

export function getDialogue(id: string): DialogueData {
  const item = getAllDialogues().find((d) => d.id === id);
  if (!item) {
    throw new Error(`Dialogue "${id}" not found`);
  }
  return item;
}

export function getAllPronDrills(): PronDrillData[] {
  if (!cachedPronDrills) {
    cachedPronDrills = readPracticeCollection("pron-drills", pronDrillSchema);
  }
  return cachedPronDrills;
}

export function getPronDrill(id: string): PronDrillData {
  const item = getAllPronDrills().find((p) => p.id === id);
  if (!item) {
    throw new Error(`PronDrill "${id}" not found`);
  }
  return item;
}

export function getAllFalseFriends(): FalseFriendData[] {
  if (cachedFalseFriends) {
    return cachedFalseFriends;
  }

  const root = resolveCourseRoot();
  const levelDirs = fs.readdirSync(root, { withFileTypes: true });
  const results: FalseFriendData[] = [];

  for (const levelDir of levelDirs) {
    if (!levelDir.isDirectory()) continue;
    const filePath = path.join(
      root,
      levelDir.name,
      "practice",
      "false-friends.json"
    );
    if (!fs.existsSync(filePath)) continue;
    const raw = readJson(filePath);
    if (Array.isArray(raw)) {
      for (const item of raw) {
        results.push(falseFriendSchema.parse(item));
      }
    }
  }

  cachedFalseFriends = results;
  return results;
}

export interface GrammarTopicEntry {
  unitOrder: number;
  unitTitleSq: string;
  topic: GrammarTopic;
}

export function getAllGrammarTopics(): GrammarTopicEntry[] {
  if (cachedGrammarTopics) {
    return cachedGrammarTopics;
  }

  const course = getCourse();
  const topics: GrammarTopicEntry[] = [];

  for (const level of course.levels) {
    for (const unitSummary of level.units
      .slice()
      .sort((a, b) => a.order - b.order)) {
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

  cachedGrammarTopics = topics;
  return topics;
}

export function getAllWritingPrompts(): WritingPromptData[] {
  if (!cachedWritingPrompts) {
    cachedWritingPrompts = readPracticeCollection(
      "writing",
      writingPromptSchema
    );
  }
  return cachedWritingPrompts;
}

export function getWritingPrompt(id: string): WritingPromptData {
  const item = getAllWritingPrompts().find((w) => w.id === id);
  if (!item) {
    throw new Error(`WritingPrompt "${id}" not found`);
  }
  return item;
}

export function getAllSpeakingScenarios(): SpeakingScenarioData[] {
  if (!cachedSpeakingScenarios) {
    cachedSpeakingScenarios = readPracticeCollection(
      "speaking",
      speakingScenarioSchema
    );
  }
  return cachedSpeakingScenarios;
}

export function getSpeakingScenario(id: string): SpeakingScenarioData {
  const item = getAllSpeakingScenarios().find((s) => s.id === id);
  if (!item) {
    throw new Error(`SpeakingScenario "${id}" not found`);
  }
  return item;
}

export function getPlacementTest(): PlacementTestData {
  if (cachedPlacementTest) {
    return cachedPlacementTest;
  }

  const root = resolveCourseRoot();
  const filePath = path.join(root, "A1", "practice", "placement-test.json");
  if (!fs.existsSync(filePath)) {
    throw new Error(`Placement test not found at ${filePath}`);
  }
  cachedPlacementTest = placementTestSchema.parse(readJson(filePath));
  return cachedPlacementTest;
}

const CEFR_SEQUENCE: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export function getAllFinalExams(): FinalExamData[] {
  if (cachedFinalExams) {
    return cachedFinalExams;
  }

  const root = resolveCourseRoot();
  const exams: FinalExamData[] = [];

  for (const code of CEFR_SEQUENCE) {
    const filePath = path.join(root, code, "practice", "final-exam.json");
    if (!fs.existsSync(filePath)) continue;
    exams.push(finalExamSchema.parse(readJson(filePath)));
  }

  cachedFinalExams = exams;
  return exams;
}

export function getFinalExam(cefrOrId: string): FinalExamData | null {
  const needle = cefrOrId.toLowerCase();
  const match = getAllFinalExams().find(
    (e) => e.cefr.toLowerCase() === needle || e.id.toLowerCase() === needle
  );
  return match ?? null;
}

function readLibraryArray<T>(
  filename: string,
  parser: { parse: (val: unknown) => T }
): T[] {
  const root = resolveLibraryRoot();
  if (!root) return [];
  const filePath = path.join(root, filename);
  if (!fs.existsSync(filePath)) return [];
  const raw = readJson(filePath);
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => parser.parse(item));
}

export function getLibraryVocab(): LibraryVocabEntry[] {
  if (!cachedLibraryVocab) {
    cachedLibraryVocab = readLibraryArray("vocab.json", libraryVocabEntrySchema);
  }
  return cachedLibraryVocab;
}

export function getIrregularVerbs(): IrregularVerbEntry[] {
  if (!cachedIrregularVerbs) {
    cachedIrregularVerbs = readLibraryArray(
      "irregular-verbs.json",
      irregularVerbEntrySchema
    );
  }
  return cachedIrregularVerbs;
}

export function getPhrasalVerbs(): PhrasalVerbEntry[] {
  if (!cachedPhrasalVerbs) {
    cachedPhrasalVerbs = readLibraryArray(
      "phrasal-verbs.json",
      phrasalVerbEntrySchema
    );
  }
  return cachedPhrasalVerbs;
}

export function getIdioms(): IdiomEntry[] {
  if (!cachedIdioms) {
    cachedIdioms = readLibraryArray("idioms.json", idiomEntrySchema);
  }
  return cachedIdioms;
}

export function getTechJargon(): TechJargonEntry[] {
  if (!cachedTechJargon) {
    cachedTechJargon = readLibraryArray("tech-jargon.json", techJargonEntrySchema);
  }
  return cachedTechJargon;
}

export function getCuratedResources(): CuratedResource[] {
  if (!cachedCuratedResources) {
    cachedCuratedResources = readLibraryArray(
      "resources.json",
      curatedResourceSchema
    );
  }
  return cachedCuratedResources;
}

export function getStudyGuides(): StudyGuideEntry[] {
  if (!cachedStudyGuides) {
    cachedStudyGuides = readLibraryArray("study-guides.json", studyGuideSchema);
  }
  return cachedStudyGuides;
}

export function getDictations(): DictationItem[] {
  if (!cachedDictations) {
    cachedDictations = readLibraryArray("dictations.json", dictationItemSchema);
  }
  return cachedDictations;
}

export function getNumberListeningItems(): NumberListeningItem[] {
  if (!cachedNumberListening) {
    cachedNumberListening = readLibraryArray(
      "numbers-listening.json",
      numberListeningItemSchema
    );
  }
  return cachedNumberListening;
}

export function getShadowingClips(): ShadowingClip[] {
  if (!cachedShadowingClips) {
    cachedShadowingClips = readLibraryArray("shadowing.json", shadowingClipSchema);
  }
  return cachedShadowingClips;
}

export function getGradedArticles(): GradedArticle[] {
  if (!cachedGradedArticles) {
    cachedGradedArticles = readLibraryArray(
      "graded-articles.json",
      gradedArticleSchema
    );
  }
  return cachedGradedArticles;
}

export function getIntlExamSets(): IntlExamSet[] {
  if (!cachedIntlExamSets) {
    cachedIntlExamSets = readLibraryArray(
      "intl-exams.json",
      intlExamSetSchema
    );
  }
  return cachedIntlExamSets;
}
