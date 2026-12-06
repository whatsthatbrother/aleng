"use client";

import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import type { FinalExamData } from "@aleng/content";
import { useGuestState } from "@/lib/progress/guest-store";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export interface ExamAttemptSummary {
  bestScore: number;
  passed: boolean;
  attempts: number;
  completedAt: string;
}

export interface UnitCheckpointRef {
  checkpointId: string;
  minScore: number;
}

interface ExamHubProps {
  exams: FinalExamData[];
  levelCheckpoints: Record<string, UnitCheckpointRef[]>;
  isAuthenticated: boolean;
  serverLessonScores: Record<string, number>;
  serverExamResults: Record<string, ExamAttemptSummary>;
}

const levelStyles: Record<
  FinalExamData["cefr"],
  {
    border: string;
    bg: string;
    badge: string;
    accentText: string;
    button: string;
  }
> = {
  A1: {
    border: "border-emerald-500/40",
    bg: "from-emerald-50/70 via-card to-card dark:from-emerald-950/30",
    badge: "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950",
    accentText: "text-emerald-700 dark:text-emerald-400",
    button:
      "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950",
  },
  A2: {
    border: "border-sky-500/40",
    bg: "from-sky-50/70 via-card to-card dark:from-sky-950/30",
    badge: "bg-sky-600 text-white dark:bg-sky-500 dark:text-zinc-950",
    accentText: "text-sky-700 dark:text-sky-400",
    button:
      "bg-sky-600 text-white hover:bg-sky-500 dark:bg-sky-500 dark:text-zinc-950",
  },
  B1: {
    border: "border-violet-500/40",
    bg: "from-violet-50/70 via-card to-card dark:from-violet-950/30",
    badge: "bg-violet-600 text-white dark:bg-violet-500 dark:text-zinc-950",
    accentText: "text-violet-700 dark:text-violet-400",
    button:
      "bg-violet-600 text-white hover:bg-violet-500 dark:bg-violet-500 dark:text-zinc-950",
  },
  B2: {
    border: "border-amber-500/40",
    bg: "from-amber-50/70 via-card to-card dark:from-amber-950/30",
    badge: "bg-amber-600 text-white dark:bg-amber-500 dark:text-zinc-950",
    accentText: "text-amber-700 dark:text-amber-400",
    button:
      "bg-amber-600 text-white hover:bg-amber-500 dark:bg-amber-500 dark:text-zinc-950",
  },
  C1: {
    border: "border-rose-500/40",
    bg: "from-rose-50/70 via-card to-card dark:from-rose-950/30",
    badge: "bg-rose-600 text-white dark:bg-rose-500 dark:text-zinc-950",
    accentText: "text-rose-700 dark:text-rose-400",
    button:
      "bg-rose-600 text-white hover:bg-rose-500 dark:bg-rose-500 dark:text-zinc-950",
  },
  C2: {
    border: "border-indigo-500/40",
    bg: "from-indigo-50/70 via-card to-card dark:from-indigo-950/30",
    badge: "bg-indigo-600 text-white dark:bg-indigo-500 dark:text-zinc-950",
    accentText: "text-indigo-700 dark:text-indigo-400",
    button:
      "bg-indigo-600 text-white hover:bg-indigo-500 dark:bg-indigo-500 dark:text-zinc-950",
  },
};

export function ExamHub({
  exams,
  levelCheckpoints,
  isAuthenticated,
  serverLessonScores,
  serverExamResults,
}: ExamHubProps) {
  const guest = useGuestState();

  const getExamStatus = (cefr: FinalExamData["cefr"]): ExamAttemptSummary | null => {
    if (isAuthenticated) {
      return serverExamResults[cefr] ?? null;
    }
    const local = guest.examResults[cefr];
    if (!local) return null;
    return {
      bestScore: local.bestScore,
      passed: local.passed,
      attempts: local.attempts,
      completedAt: local.completedAt,
    };
  };

  const getPassedUnitsCount = (cefr: string): { done: number; total: number } => {
    const specs = levelCheckpoints[cefr] ?? [];
    const done = specs.filter((spec) => {
      const score = isAuthenticated
        ? serverLessonScores[spec.checkpointId]
        : guest.completedLessons[spec.checkpointId]?.bestScore;
      return score !== undefined && score >= spec.minScore;
    }).length;
    return { done, total: specs.length };
  };

  const certifiedCount = exams.filter((e) => getExamStatus(e.cefr)?.passed).length;
  const certifiedPct =
    exams.length > 0 ? Math.round((certifiedCount / exams.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Provimet Finale (A1–C2)
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Testo zotërimin e plotë të çdo niveli CEFR në 5 aftësi: Fjalor,
            Gramatikë, Lexim, Dëgjim dhe Shkrim. Pragu i certifikatës: 75%.
          </p>
        </div>
      </div>

      <Card className="border-border/80 bg-gradient-to-br from-emerald-50/60 via-card to-card dark:from-emerald-950/25">
        <CardContent className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-bold">
              <GraduationCap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Certifikata të fituara
            </span>
            <span className="text-sm font-extrabold">
              {certifiedCount} / {exams.length} nivele
            </span>
          </div>
          <Progress value={certifiedPct} className="h-2.5" />
          <p className="text-xs text-muted-foreground">
            Çdo provim mund të jepet në çdo kohë dhe të riprovohet pa kufizim
            për të përmirësuar rezultatin tënd.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        {exams.map((exam) => {
          const theme = levelStyles[exam.cefr];
          const status = getExamStatus(exam.cefr);
          const readiness = getPassedUnitsCount(exam.cefr);
          const passPct = Math.round(exam.passingScore * 100);

          return (
            <Card
              key={exam.id}
              className={cn(
                "flex flex-col justify-between bg-gradient-to-br transition-shadow hover:shadow-md",
                theme.border,
                theme.bg
              )}
            >
              <CardHeader className="pb-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge className={cn("font-bold text-xs", theme.badge)}>
                    Niveli {exam.cefr}
                  </Badge>

                  {status?.passed ? (
                    <Badge
                      variant="secondary"
                      className="bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 font-bold text-xs"
                    >
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                      Certifikuar • {Math.round(status.bestScore * 100)}%
                    </Badge>
                  ) : status ? (
                    <Badge
                      variant="secondary"
                      className="bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-bold text-xs"
                    >
                      Më i miri: {Math.round(status.bestScore * 100)}%
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-xs font-semibold">
                      Gati
                    </Badge>
                  )}
                </div>

                <CardTitle className="text-base leading-snug">
                  {exam.titleSq}
                </CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  {exam.subtitleSq}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3 pt-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-background/60 px-2 py-0.5">
                    <Award className="h-3 w-3" />
                    {exam.questions.length} pyetje + 1 shkrim
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-background/60 px-2 py-0.5">
                    <Clock className="h-3 w-3" />
                    {exam.durationMinutes} min • ≥ {passPct}%
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md border border-border/70 bg-background/60 px-2 py-0.5 font-bold",
                      theme.accentText
                    )}
                  >
                    <Sparkles className="h-3 w-3" />+{exam.xp} XP
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Njësitë e kaluara ({exam.cefr}):</span>
                  <span className="font-bold text-foreground">
                    {readiness.done} / {readiness.total}
                  </span>
                </div>

                <Link
                  href={`/exams/${exam.cefr}`}
                  className={cn(
                    buttonVariants({ size: "default" }),
                    "w-full justify-between font-bold",
                    theme.button
                  )}
                >
                  <span>
                    {status?.passed
                      ? "Shiko Certifikatën / Përsërit"
                      : status
                        ? "Riprovo Provimin"
                        : `Fillo Provimin ${exam.cefr}`}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
