export interface SrsCardRecord {
  id: string;
  itemType: "vocab" | "phrase";
  itemId: string;
  due: string;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: number;
  lastReview: string | null;
}

export interface MistakeRecord {
  id: string;
  exerciseId: string;
  errorTag: string;
  createdAt: string;
  resolved: boolean;
}
