export const DEFAULT_UNIT_UNLOCK_SCORE = 0.8;
export const DEFAULT_LEVEL_SKILL_MIN_SCORE = 0.75;

export const EXAM_SKILLS = [
  "listening",
  "speaking",
  "reading",
  "writing",
] as const;
export type ExamSkill = (typeof EXAM_SKILLS)[number];

export interface UnitUnlockInput {
  unitOrder: number;
  previousUnitCheckpointScore?: number | null;
  minCheckpointScore?: number;
}

export function isUnitUnlocked({
  unitOrder,
  previousUnitCheckpointScore,
  minCheckpointScore = DEFAULT_UNIT_UNLOCK_SCORE,
}: UnitUnlockInput): boolean {
  if (unitOrder <= 1) return true;
  if (
    previousUnitCheckpointScore === undefined ||
    previousUnitCheckpointScore === null
  ) {
    return false;
  }
  return previousUnitCheckpointScore >= minCheckpointScore;
}

export interface LevelUnlockInput {
  levelOrder: number;
  previousLevelExamScores?: Partial<Record<ExamSkill, number>> | null;
  minSkillScore?: number;
}

export function isLevelUnlocked({
  levelOrder,
  previousLevelExamScores,
  minSkillScore = DEFAULT_LEVEL_SKILL_MIN_SCORE,
}: LevelUnlockInput): boolean {
  if (levelOrder <= 1) return true;
  if (!previousLevelExamScores) return false;

  return EXAM_SKILLS.every((skill) => {
    const score = previousLevelExamScores[skill];
    return typeof score === "number" && score >= minSkillScore;
  });
}
