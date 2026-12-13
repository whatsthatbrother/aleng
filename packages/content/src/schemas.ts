import { z } from "zod";

export const cefrEnum = z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]);
export type CefrLevel = z.infer<typeof cefrEnum>;

export const skillEnum = z.enum([
  "listening",
  "speaking",
  "reading",
  "writing",
  "vocab",
  "grammar",
]);
export type SkillType = z.infer<typeof skillEnum>;

export const lessonTypeEnum = z.enum([
  "vocab",
  "grammar",
  "phrases",
  "listening",
  "pron",
  "speaking",
  "reading",
  "writing",
  "review",
  "checkpoint",
]);
export type LessonType = z.infer<typeof lessonTypeEnum>;

export const errorTagEnum = z.enum([
  "ALB_ARTICLE_OMISSION",
  "ALB_ARTICLE_MISUSE",
  "ALB_SUBJECT_DROP",
  "ALB_DO_SUPPORT",
  "ALB_DOUBLE_NEGATION",
  "ALB_PRESENT_PERFECT",
  "ALB_WORD_ORDER",
  "ALB_ADJ_POSITION",
  "ALB_GENDER_PRONOUN",
  "ALB_UNCOUNTABLE",
  "ALB_PREPOSITION",
  "ALB_MAKE_DO",
  "ALB_SAY_TELL",
  "ALB_FALSE_FRIEND",
  "ALB_3RD_PERSON_S",
  "ALB_SPELLING_PRONUNCIATION",
  "ALB_V_FOR_W",
  "ALB_TH_SPELLING",
  "ALB_SHORT_LONG_VOWEL",
  "ALB_AE_VOWEL",
]);
export type ErrorTag = z.infer<typeof errorTagEnum>;

const baseExerciseFields = {
  id: z.string().min(1),
  errorTags: z.array(errorTagEnum).default([]),
  explanationSq: z.string().min(1),
};

export const multipleChoiceExerciseSchema = z.object({
  ...baseExerciseFields,
  kind: z.literal("multiple_choice"),
  promptSq: z.string().min(1),
  promptEn: z.string().optional(),
  options: z.array(z.string().min(1)).min(2),
  correctIndex: z.number().int().nonnegative(),
});

export const translateSqEnExerciseSchema = z.object({
  ...baseExerciseFields,
  kind: z.literal("translate_sq_en"),
  promptSq: z.string().min(1),
  acceptedEn: z.array(z.string().min(1)).min(1),
  hintSq: z.string().optional(),
});

export const translateEnSqExerciseSchema = z.object({
  ...baseExerciseFields,
  kind: z.literal("translate_en_sq"),
  promptEn: z.string().min(1),
  acceptedSq: z.array(z.string().min(1)).min(1),
  hintSq: z.string().optional(),
});

export const wordBankExerciseSchema = z.object({
  ...baseExerciseFields,
  kind: z.literal("word_bank"),
  promptSq: z.string().min(1),
  tokens: z.array(z.string().min(1)).min(2),
  acceptedEn: z.array(z.string().min(1)).min(1),
});

export const fillBlankExerciseSchema = z.object({
  ...baseExerciseFields,
  kind: z.literal("fill_blank"),
  promptSq: z.string().min(1),
  sentenceWithBlank: z.string().min(1),
  accepted: z.array(z.string().min(1)).min(1),
  options: z.array(z.string().min(1)).optional(),
});

export const matchPairsExerciseSchema = z.object({
  ...baseExerciseFields,
  kind: z.literal("match_pairs"),
  promptSq: z.string().min(1),
  pairs: z
    .array(
      z.object({
        id: z.string().min(1),
        en: z.string().min(1),
        sq: z.string().min(1),
      })
    )
    .min(2),
});

export const listenSelectExerciseSchema = z.object({
  ...baseExerciseFields,
  kind: z.literal("listen_select"),
  promptSq: z.string().min(1),
  audioTextEn: z.string().min(1),
  audioUrl: z.string().optional(),
  options: z.array(z.string().min(1)).min(2),
  correctIndex: z.number().int().nonnegative(),
});

export const reorderSentenceExerciseSchema = z.object({
  ...baseExerciseFields,
  kind: z.literal("reorder_sentence"),
  promptSq: z.string().min(1),
  tokens: z.array(z.string().min(1)).min(2),
  acceptedEn: z.array(z.string().min(1)).min(1),
});

export const exerciseSchema = z.discriminatedUnion("kind", [
  multipleChoiceExerciseSchema,
  translateSqEnExerciseSchema,
  translateEnSqExerciseSchema,
  wordBankExerciseSchema,
  fillBlankExerciseSchema,
  matchPairsExerciseSchema,
  listenSelectExerciseSchema,
  reorderSentenceExerciseSchema,
]);
export type Exercise = z.infer<typeof exerciseSchema>;

export const vocabSenseSchema = z.object({
  meaningSq: z.string().min(1),
  exampleEn: z.string().min(1),
  exampleSq: z.string().min(1),
  collocations: z.array(z.string()).default([]),
});

export const vocabItemSchema = z.object({
  id: z.string().min(1),
  lemma: z.string().min(1),
  pos: z.enum([
    "noun",
    "verb",
    "adjective",
    "adverb",
    "pronoun",
    "preposition",
    "conjunction",
    "interjection",
    "phrase",
  ]),
  ipaUs: z.string().min(1),
  ipaUk: z.string().min(1),
  cefr: cefrEnum,
  freqRank: z.number().int().positive().optional(),
  senses: z.array(vocabSenseSchema).min(1),
});
export type VocabItem = z.infer<typeof vocabItemSchema>;

export const phraseSchema = z.object({
  id: z.string().min(1),
  textEn: z.string().min(1),
  meaningSq: z.string().min(1),
  register: z.enum(["formal", "neutral", "informal", "slang"]),
  contextSq: z.string().min(1),
  exampleEn: z.string().min(1),
  exampleSq: z.string().min(1),
  cefr: cefrEnum,
});
export type PhraseItem = z.infer<typeof phraseSchema>;

export const grammarTopicSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  cefr: cefrEnum,
  titleSq: z.string().min(1),
  explanationSq: z.string().min(1),
  albanianContrastSq: z.string().min(1),
  commonErrors: z
    .array(
      z.object({
        wrong: z.string().min(1),
        right: z.string().min(1),
        noteSq: z.string().min(1),
        errorTag: errorTagEnum,
      })
    )
    .default([]),
});
export type GrammarTopic = z.infer<typeof grammarTopicSchema>;

export const unitSummarySchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  slug: z.string().min(1),
  theme: z.string().min(1),
  titleSq: z.string().min(1),
  descriptionSq: z.string().min(1),
  canDoSq: z.array(z.string().min(1)).min(1),
});
export type UnitSummary = z.infer<typeof unitSummarySchema>;

export const levelSchema = z.object({
  id: z.string().min(1),
  code: cefrEnum,
  order: z.number().int().positive(),
  titleSq: z.string().min(1),
  canDoSq: z.array(z.string().min(1)).min(1),
  units: z.array(unitSummarySchema).min(1),
});
export type LevelData = z.infer<typeof levelSchema>;

export const unitSchema = z.object({
  id: z.string().min(1),
  levelCode: cefrEnum,
  order: z.number().int().positive(),
  slug: z.string().min(1),
  theme: z.string().min(1),
  titleSq: z.string().min(1),
  descriptionSq: z.string().min(1),
  canDoSq: z.array(z.string().min(1)).min(1),
  lessonIds: z.array(z.string().min(1)).min(1),
  dialogueIds: z.array(z.string().min(1)).optional(),
  readingIds: z.array(z.string().min(1)).optional(),
  speakingIds: z.array(z.string().min(1)).optional(),
  writingIds: z.array(z.string().min(1)).optional(),
  pronDrillIds: z.array(z.string().min(1)).optional(),
  unlockRule: z
    .object({
      minCheckpointScore: z.number().min(0).max(1).default(0.8),
    })
    .default({ minCheckpointScore: 0.8 }),
});
export type UnitData = z.infer<typeof unitSchema>;

export const learnFormulaBlockSchema = z.object({
  kind: z.literal("formula"),
  titleSq: z.string().min(1).optional(),
  en: z.string().min(1),
  noteSq: z.string().min(1),
});

export const learnTableBlockSchema = z.object({
  kind: z.literal("table"),
  titleSq: z.string().min(1).optional(),
  headers: z.array(z.string().min(1)).min(1),
  rows: z.array(z.array(z.string().min(1))).min(1),
});

export const learnExamplesBlockSchema = z.object({
  kind: z.literal("examples"),
  titleSq: z.string().min(1).optional(),
  items: z
    .array(
      z.object({
        en: z.string().min(1),
        sq: z.string().min(1),
        tokens: z.array(z.string().min(1)).optional(),
      })
    )
    .min(1),
});

export const learnContrastBlockSchema = z.object({
  kind: z.literal("contrast"),
  titleSq: z.string().min(1).optional(),
  wrong: z.string().min(1),
  right: z.string().min(1),
  whySq: z.string().min(1),
});

export const learnCheckBlockSchema = z.object({
  kind: z.literal("check"),
  titleSq: z.string().min(1).optional(),
  promptSq: z.string().min(1),
  options: z.array(z.string().min(1)).min(2),
  correctIndex: z.number().int().nonnegative(),
  explanationSq: z.string().min(1),
});

export const learnBlockSchema = z.discriminatedUnion("kind", [
  learnFormulaBlockSchema,
  learnTableBlockSchema,
  learnExamplesBlockSchema,
  learnContrastBlockSchema,
  learnCheckBlockSchema,
]);
export type LearnBlock = z.infer<typeof learnBlockSchema>;

export const lessonSchema = z.object({
  id: z.string().min(1),
  unitId: z.string().min(1),
  order: z.number().int().positive(),
  day: z.number().int().min(1).max(8).optional(),
  section: z.number().int().min(1).max(5).optional(),
  type: lessonTypeEnum,
  titleSq: z.string().min(1),
  estMinutes: z.number().int().positive().default(4),
  xp: z.number().int().positive().default(15),
  refId: z.string().min(1).optional(),
  learn: z.array(learnBlockSchema).optional(),
  vocabItems: z.array(vocabItemSchema).optional(),
  phrases: z.array(phraseSchema).optional(),
  grammarTopic: grammarTopicSchema.optional(),
  exercises: z.array(exerciseSchema).min(1),
});
export type LessonData = z.infer<typeof lessonSchema>;

export const practiceQuizQuestionSchema = z.object({
  id: z.string().min(1),
  promptSq: z.string().min(1),
  options: z.array(z.string().min(1)).min(2),
  correctIndex: z.number().int().nonnegative(),
  explanationSq: z.string().min(1),
});
export type PracticeQuizQuestion = z.infer<typeof practiceQuizQuestionSchema>;

export const readingGlossaryEntrySchema = z.object({
  id: z.string().min(1),
  word: z.string().min(1),
  meaningSq: z.string().min(1),
  ipaUs: z.string().min(1),
  ipaUk: z.string().min(1),
  exampleEn: z.string().min(1),
  exampleSq: z.string().min(1),
});
export type ReadingGlossaryEntry = z.infer<typeof readingGlossaryEntrySchema>;

export const readingParagraphSchema = z.object({
  id: z.string().min(1),
  textEn: z.string().min(1),
  translationSq: z.string().min(1),
});

export const readingSchema = z.object({
  id: z.string().min(1),
  cefr: cefrEnum,
  genre: z.enum(["story", "article", "email", "dialogue_story"]),
  titleEn: z.string().min(1),
  titleSq: z.string().min(1),
  summarySq: z.string().min(1),
  estMinutes: z.number().int().positive().default(4),
  xp: z.number().int().positive().default(20),
  paragraphs: z.array(readingParagraphSchema).min(2),
  glossary: z.array(readingGlossaryEntrySchema).min(3),
  quiz: z.array(practiceQuizQuestionSchema).min(3),
});
export type ReadingData = z.infer<typeof readingSchema>;

export const dialogueSpeakerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  roleSq: z.string().min(1),
});

export const dialogueLineSchema = z.object({
  id: z.string().min(1),
  speakerId: z.string().min(1),
  textEn: z.string().min(1),
  translationSq: z.string().min(1),
});

export const dialogueSchema = z.object({
  id: z.string().min(1),
  cefr: cefrEnum,
  titleEn: z.string().min(1),
  titleSq: z.string().min(1),
  settingSq: z.string().min(1),
  estMinutes: z.number().int().positive().default(3),
  xp: z.number().int().positive().default(20),
  speakers: z.array(dialogueSpeakerSchema).min(2),
  transcript: z.array(dialogueLineSchema).min(4),
  quiz: z.array(practiceQuizQuestionSchema).min(3),
});
export type DialogueData = z.infer<typeof dialogueSchema>;

export const minimalPairSchema = z.object({
  id: z.string().min(1),
  wordA: z.string().min(1),
  ipaA: z.string().min(1),
  meaningASq: z.string().min(1),
  wordB: z.string().min(1),
  ipaB: z.string().min(1),
  meaningBSq: z.string().min(1),
});

export const pronDrillSchema = z.object({
  id: z.string().min(1),
  cefr: cefrEnum,
  phoneme: z.string().min(1),
  titleSq: z.string().min(1),
  subtitleSq: z.string().min(1),
  albanianTipSq: z.string().min(1),
  errorTag: errorTagEnum,
  xp: z.number().int().positive().default(15),
  minimalPairs: z.array(minimalPairSchema).min(3),
  words: z
    .array(
      z.object({
        word: z.string().min(1),
        ipaUs: z.string().min(1),
        ipaUk: z.string().min(1),
        meaningSq: z.string().min(1),
      })
    )
    .min(4),
  sentences: z
    .array(
      z.object({
        textEn: z.string().min(1),
        translationSq: z.string().min(1),
      })
    )
    .min(2),
});
export type PronDrillData = z.infer<typeof pronDrillSchema>;

export const falseFriendSchema = z.object({
  id: z.string().min(1),
  en: z.string().min(1),
  sqLooksLike: z.string().min(1),
  realMeaningSq: z.string().min(1),
  exampleEn: z.string().min(1),
  exampleSq: z.string().min(1),
  noteSq: z.string().min(1),
});
export type FalseFriendData = z.infer<typeof falseFriendSchema>;

export const writingPromptSchema = z.object({
  id: z.string().min(1),
  cefr: cefrEnum,
  genre: z.enum(["intro", "routine", "message", "email", "essay"]),
  titleSq: z.string().min(1),
  instructionsSq: z.string().min(1),
  minWords: z.number().int().positive(),
  xp: z.number().int().positive().default(25),
  requiredKeywords: z
    .array(
      z.object({
        word: z.string().min(1),
        labelSq: z.string().min(1),
      })
    )
    .min(2),
  checklistSq: z.array(z.string().min(1)).min(2),
  modelAnswerEn: z.string().min(1),
  modelAnswerSq: z.string().min(1),
});
export type WritingPromptData = z.infer<typeof writingPromptSchema>;

export const speakingTurnSchema = z.object({
  id: z.string().min(1),
  aiTextEn: z.string().min(1),
  aiTranslationSq: z.string().min(1),
  goalSq: z.string().min(1),
  hintEn: z.string().min(1),
  acceptedKeywords: z.array(z.string().min(1)).min(1),
  sampleReplyEn: z.string().min(1),
});

export const speakingScenarioSchema = z.object({
  id: z.string().min(1),
  cefr: cefrEnum,
  titleSq: z.string().min(1),
  settingSq: z.string().min(1),
  aiPersonaName: z.string().min(1),
  aiPersonaRoleSq: z.string().min(1),
  xp: z.number().int().positive().default(25),
  goalsSq: z.array(z.string().min(1)).min(2),
  targetPhrases: z.array(z.string().min(1)).min(2),
  turns: z.array(speakingTurnSchema).min(3),
});
export type SpeakingScenarioData = z.infer<typeof speakingScenarioSchema>;

export const placementQuestionSchema = z.object({
  id: z.string().min(1),
  cefr: cefrEnum,
  skill: z.enum(["vocab", "grammar", "reading", "listening"]),
  promptSq: z.string().min(1),
  contextEn: z.string().optional(),
  audioTextEn: z.string().optional(),
  options: z.array(z.string().min(1)).min(2),
  correctIndex: z.number().int().nonnegative(),
  explanationSq: z.string().min(1),
});

export const placementTestSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("placement"),
  titleSq: z.string().min(1),
  descriptionSq: z.string().min(1),
  xp: z.number().int().positive().default(30),
  questions: z.array(placementQuestionSchema).length(18),
});
export type PlacementTestData = z.infer<typeof placementTestSchema>;

export const finalExamQuestionSchema = z.object({
  id: z.string().min(1),
  skill: z.enum(["vocab", "grammar", "reading", "listening"]),
  passageId: z.string().min(1).optional(),
  promptSq: z.string().min(1),
  contextEn: z.string().optional(),
  audioTextEn: z.string().optional(),
  options: z.array(z.string().min(1)).min(4),
  correctIndex: z.number().int().nonnegative(),
  explanationSq: z.string().min(1),
});
export type FinalExamQuestion = z.infer<typeof finalExamQuestionSchema>;

export const finalExamReadingPassageSchema = z.object({
  id: z.string().min(1),
  titleEn: z.string().min(1),
  titleSq: z.string().min(1),
  textEn: z.string().min(1),
});

export const finalExamWritingTaskSchema = z.object({
  titleSq: z.string().min(1),
  promptSq: z.string().min(1),
  minWords: z.number().int().positive(),
  requiredKeywords: z
    .array(
      z.object({
        word: z.string().min(1),
        labelSq: z.string().min(1),
      })
    )
    .min(3),
  modelAnswerEn: z.string().min(1),
});

export const finalExamSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("level_exam"),
  cefr: cefrEnum,
  titleSq: z.string().min(1),
  subtitleSq: z.string().min(1),
  certificateTitleSq: z.string().min(1),
  durationMinutes: z.number().int().positive(),
  passingScore: z.number().min(0.5).max(1).default(0.75),
  xp: z.number().int().positive(),
  questionsPerAttempt: z.number().int().min(16).max(60).default(20),
  minPerSkill: z
    .object({
      vocab: z.number().int().min(1).default(5),
      grammar: z.number().int().min(1).default(5),
      reading: z.number().int().min(1).default(5),
      listening: z.number().int().min(1).default(5),
    })
    .default({ vocab: 5, grammar: 5, reading: 5, listening: 5 }),
  readingPassages: z.array(finalExamReadingPassageSchema).min(3),
  questions: z.array(finalExamQuestionSchema).min(60),
  writingTask: finalExamWritingTaskSchema,
});
export type FinalExamData = z.infer<typeof finalExamSchema>;

// ─── Biblioteka e Anglishtes (Library) Schemas ──────────────────────────────

export const libraryVocabEntrySchema = z.object({
  id: z.string().min(1),
  lemma: z.string().min(1),
  pos: z.enum([
    "noun",
    "verb",
    "adjective",
    "adverb",
    "pronoun",
    "preposition",
    "conjunction",
    "interjection",
    "phrase",
  ]),
  cefr: cefrEnum,
  topic: z.string().min(1),
  ipaUs: z.string().min(1),
  ipaUk: z.string().min(1),
  meaningSq: z.string().min(1),
  exampleEn: z.string().min(1),
  exampleSq: z.string().min(1),
});
export type LibraryVocabEntry = z.infer<typeof libraryVocabEntrySchema>;

export const irregularVerbEntrySchema = z.object({
  id: z.string().min(1),
  base: z.string().min(1),
  past: z.string().min(1),
  participle: z.string().min(1),
  cefr: cefrEnum,
  group: z.enum(["A-A-A", "A-B-B", "A-B-C", "A-B-A", "i-a-u"]),
  meaningSq: z.string().min(1),
  ipaBase: z.string().min(1),
  ipaPast: z.string().min(1),
  ipaParticiple: z.string().min(1),
  exampleEn: z.string().min(1),
  exampleSq: z.string().min(1),
  commonTrapSq: z.string().optional(),
});
export type IrregularVerbEntry = z.infer<typeof irregularVerbEntrySchema>;

export const phrasalVerbEntrySchema = z.object({
  id: z.string().min(1),
  verb: z.string().min(1),
  textEn: z.string().min(1),
  cefr: cefrEnum,
  separable: z.boolean(),
  meaningSq: z.string().min(1),
  exampleEn: z.string().min(1),
  exampleSq: z.string().min(1),
  noteSq: z.string().optional(),
});
export type PhrasalVerbEntry = z.infer<typeof phrasalVerbEntrySchema>;

export const idiomEntrySchema = z.object({
  id: z.string().min(1),
  textEn: z.string().min(1),
  cefr: cefrEnum,
  register: z.enum(["formal", "neutral", "informal", "slang"]),
  meaningSq: z.string().min(1),
  albanianEquivalentSq: z.string().optional(),
  exampleEn: z.string().min(1),
  exampleSq: z.string().min(1),
});
export type IdiomEntry = z.infer<typeof idiomEntrySchema>;

export const techJargonEntrySchema = z.object({
  id: z.string().min(1),
  term: z.string().min(1),
  category: z.enum(["Tech & IT", "Biznes & Zyrë", "Akademike"]),
  cefr: cefrEnum,
  ipaUs: z.string().min(1),
  ipaUk: z.string().min(1),
  commonMistakeSq: z.string().min(1),
  meaningSq: z.string().min(1),
  exampleEn: z.string().min(1),
  exampleSq: z.string().min(1),
});
export type TechJargonEntry = z.infer<typeof techJargonEntrySchema>;

export const curatedResourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  url: z.string().url(),
  category: z.enum([
    "methods",
    "podcasts",
    "radio",
    "listening",
    "speaking",
    "watching",
    "reading",
    "writing",
    "ai",
    "grammar",
    "vocabulary",
    "tools",
    "tests",
    "classes",
    "faq",
  ]),
  subCategorySq: z.string().min(1),
  descriptionSq: z.string().min(1),
  howToUseSq: z.string().min(1),
  cefrMin: cefrEnum,
  cefrMax: cefrEnum,
  mediaType: z.enum([
    "podcast",
    "radio",
    "youtube",
    "tv",
    "book",
    "article",
    "tool",
    "app",
    "guide",
    "course",
    "test",
  ]),
  featured: z.boolean().default(false),
});
export type CuratedResource = z.infer<typeof curatedResourceSchema>;

export const studyGuideSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["method", "faq"]),
  titleSq: z.string().min(1),
  summarySq: z.string().min(1),
  stepsSq: z.array(z.string().min(1)).min(2),
  alengTipSq: z.string().min(1),
});
export type StudyGuideEntry = z.infer<typeof studyGuideSchema>;

export const dictationItemSchema = z.object({
  id: z.string().min(1),
  cefr: cefrEnum,
  topicSq: z.string().min(1),
  sentenceEn: z.string().min(1),
  translationSq: z.string().min(1),
  hintSq: z.string().min(1),
  xp: z.number().int().min(10).max(40).default(15),
});
export type DictationItem = z.infer<typeof dictationItemSchema>;

export const numberListeningItemSchema = z.object({
  id: z.string().min(1),
  category: z.enum(["time", "date", "price", "phone", "quantity"]),
  cefr: cefrEnum,
  contextSq: z.string().min(1),
  spokenEn: z.string().min(1),
  promptSq: z.string().min(1),
  acceptedAnswers: z.array(z.string().min(1)).min(1),
  displayAnswer: z.string().min(1),
  translationSq: z.string().min(1),
});
export type NumberListeningItem = z.infer<typeof numberListeningItemSchema>;

export const shadowingLineSchema = z.object({
  id: z.string().min(1),
  textEn: z.string().min(1),
  translationSq: z.string().min(1),
  stressGuideEn: z.string().min(1),
});

export const shadowingClipSchema = z.object({
  id: z.string().min(1),
  cefr: cefrEnum,
  titleSq: z.string().min(1),
  situationSq: z.string().min(1),
  focusSq: z.string().min(1),
  lines: z.array(shadowingLineSchema).min(3),
  xp: z.number().int().min(15).max(40).default(20),
});
export type ShadowingClip = z.infer<typeof shadowingClipSchema>;

export const gradedLevelSchema = z.object({
  cefrLabel: z.string().min(1),
  paragraphs: z
    .array(
      z.object({
        id: z.string().min(1),
        textEn: z.string().min(1),
        translationSq: z.string().min(1),
      })
    )
    .min(2),
  keyWords: z
    .array(
      z.object({
        word: z.string().min(1),
        meaningSq: z.string().min(1),
      })
    )
    .min(3),
});

export const gradedArticleSchema = z.object({
  id: z.string().min(1),
  topicSq: z.string().min(1),
  titleSq: z.string().min(1),
  titleEn: z.string().min(1),
  levels: z.object({
    L1: gradedLevelSchema,
    L2: gradedLevelSchema,
    L3: gradedLevelSchema,
  }),
  quiz: z
    .array(
      z.object({
        id: z.string().min(1),
        questionSq: z.string().min(1),
        options: z.array(z.string().min(1)).length(4),
        correctIndex: z.number().int().min(0).max(3),
        explanationSq: z.string().min(1),
      })
    )
    .min(2),
  xp: z.number().int().min(15).max(50).default(25),
});
export type GradedArticle = z.infer<typeof gradedArticleSchema>;

export const intlExamQuestionSchema = z.object({
  id: z.string().min(1),
  promptEn: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanationSq: z.string().min(1),
});

export const intlExamSetSchema = z.object({
  id: z.string().min(1),
  examType: z.enum(["IELTS", "TOEFL"]),
  titleSq: z.string().min(1),
  targetBandSq: z.string().min(1),
  timeMinutes: z.number().int().min(5).max(60).default(12),
  readingPassageTitleEn: z.string().min(1),
  readingPassageEn: z.string().min(1),
  readingQuestions: z.array(intlExamQuestionSchema).min(2),
  listeningContextSq: z.string().min(1),
  listeningScriptEn: z.string().min(1),
  listeningQuestions: z.array(intlExamQuestionSchema).min(2),
  writingPromptEn: z.string().min(1),
  writingTipsSq: z.string().min(1),
  writingMinWords: z.number().int().min(20).max(250).default(45),
  writingKeywords: z.array(z.string().min(1)).min(2),
  xp: z.number().int().min(20).max(80).default(40),
});
export type IntlExamSet = z.infer<typeof intlExamSetSchema>;
