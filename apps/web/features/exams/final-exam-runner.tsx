"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Headphones,
  PenLine,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import type { FinalExamData } from "@aleng/content";
import {
  evaluateWritingSubmission,
  getNextCefrLevel,
  type FinalExamResult,
  type FinalExamSkill,
  type WritingEvalResult,
} from "@aleng/core";
import {
  recordGuestExamResult,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { speakEnglish } from "@/lib/speech/tts";
import {
  submitFinalExamAction,
  type ExamReviewItem,
} from "@/features/practice/actions";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export type ClientFinalExamQuestion = Omit<
  FinalExamData["questions"][number],
  "correctIndex" | "explanationSq"
>;

export type ClientFinalExamData = Omit<
  FinalExamData,
  "questions" | "writingTask"
> & {
  questions: ClientFinalExamQuestion[];
  writingTask: Omit<FinalExamData["writingTask"], "modelAnswerEn">;
};

export interface PreviousExamSnapshot {
  bestScore: number;
  passed: boolean;
  attempts: number;
  perSkillScores: Record<string, number>;
  completedAt: string;
  certificateId?: string;
}

interface FinalExamRunnerProps {
  exam: ClientFinalExamData;
  sessionId?: string | null;
  isAuthenticated: boolean;
  displayName: string;
  initialAccent?: AccentPref;
  todayIso: string;
  previousResult?: PreviousExamSnapshot | null;
  cooldownUntilIso?: string | null;
}

function formatCooldownSq(totalMinutes: number): string {
  if (totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return mins > 0 ? `${hours} orë e ${mins} min` : `${hours} orë`;
  }
  return `${totalMinutes} min`;
}

function shuffleClientArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

const skillLabelsSq: Record<FinalExamSkill, string> = {
  vocab: "Fjalori",
  grammar: "Gramatika",
  reading: "Leximi",
  listening: "Dëgjimi",
  writing: "Shkrimi",
};

const themeByCefr: Record<
  FinalExamData["cefr"],
  {
    badge: string;
    cardBorder: string;
    certBg: string;
    primaryBtn: string;
    selectedOpt: string;
    accentText: string;
  }
> = {
  A1: {
    badge: "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950",
    cardBorder: "border-emerald-500/45",
    certBg: "from-emerald-50/85 via-card to-amber-50/40 dark:from-emerald-950/35 dark:to-amber-950/20",
    primaryBtn:
      "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950",
    selectedOpt:
      "border-emerald-500 bg-emerald-500/10 text-emerald-950 dark:text-emerald-200",
    accentText: "text-emerald-700 dark:text-emerald-400",
  },
  A2: {
    badge: "bg-sky-600 text-white dark:bg-sky-500 dark:text-zinc-950",
    cardBorder: "border-sky-500/45",
    certBg: "from-sky-50/85 via-card to-amber-50/40 dark:from-sky-950/35 dark:to-amber-950/20",
    primaryBtn:
      "bg-sky-600 text-white hover:bg-sky-500 dark:bg-sky-500 dark:text-zinc-950",
    selectedOpt:
      "border-sky-500 bg-sky-500/10 text-sky-950 dark:text-sky-200",
    accentText: "text-sky-700 dark:text-sky-400",
  },
  B1: {
    badge: "bg-violet-600 text-white dark:bg-violet-500 dark:text-zinc-950",
    cardBorder: "border-violet-500/45",
    certBg: "from-violet-50/85 via-card to-amber-50/40 dark:from-violet-950/35 dark:to-amber-950/20",
    primaryBtn:
      "bg-violet-600 text-white hover:bg-violet-500 dark:bg-violet-500 dark:text-zinc-950",
    selectedOpt:
      "border-violet-500 bg-violet-500/10 text-violet-950 dark:text-violet-200",
    accentText: "text-violet-700 dark:text-violet-400",
  },
  B2: {
    badge: "bg-amber-600 text-white dark:bg-amber-500 dark:text-zinc-950",
    cardBorder: "border-amber-500/45",
    certBg: "from-amber-50/85 via-card to-emerald-50/40 dark:from-amber-950/35 dark:to-emerald-950/20",
    primaryBtn:
      "bg-amber-600 text-white hover:bg-amber-500 dark:bg-amber-500 dark:text-zinc-950",
    selectedOpt:
      "border-amber-500 bg-amber-500/10 text-amber-950 dark:text-amber-200",
    accentText: "text-amber-700 dark:text-amber-400",
  },
  C1: {
    badge: "bg-rose-600 text-white dark:bg-rose-500 dark:text-zinc-950",
    cardBorder: "border-rose-500/45",
    certBg: "from-rose-50/85 via-card to-amber-50/40 dark:from-rose-950/35 dark:to-amber-950/20",
    primaryBtn:
      "bg-rose-600 text-white hover:bg-rose-500 dark:bg-rose-500 dark:text-zinc-950",
    selectedOpt:
      "border-rose-500 bg-rose-500/10 text-rose-950 dark:text-rose-200",
    accentText: "text-rose-700 dark:text-rose-400",
  },
  C2: {
    badge: "bg-indigo-600 text-white dark:bg-indigo-500 dark:text-zinc-950",
    cardBorder: "border-indigo-500/45",
    certBg: "from-indigo-50/85 via-card to-amber-50/40 dark:from-indigo-950/35 dark:to-amber-950/20",
    primaryBtn:
      "bg-indigo-600 text-white hover:bg-indigo-500 dark:bg-indigo-500 dark:text-zinc-950",
    selectedOpt:
      "border-indigo-500 bg-indigo-500/10 text-indigo-950 dark:text-indigo-200",
    accentText: "text-indigo-700 dark:text-indigo-400",
  },
};

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function FinalExamRunner({
  exam,
  sessionId = null,
  isAuthenticated,
  displayName,
  initialAccent,
  todayIso,
  previousResult = null,
  cooldownUntilIso = null,
}: FinalExamRunnerProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;
  const learnerName = isAuthenticated ? displayName : guest.displayName;
  const theme = themeByCefr[exam.cefr];

  const [phase, setPhase] = useState<"intro" | "taking" | "results">("intro");
  const [activeQuestions, setActiveQuestions] = useState<ClientFinalExamQuestion[]>(
    exam.questions
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedByQuestionId, setSelectedByQuestionId] = useState<
    Record<string, string>
  >({});
  const [writingText, setWritingText] = useState("");
  const [showPassage, setShowPassage] = useState(true);
  const [showModelAnswer, setShowModelAnswer] = useState(false);
  const [showQuestionReview, setShowQuestionReview] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(exam.durationMinutes * 60);
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState<string | null>(
    cooldownUntilIso
  );
  const [nowTickMs, setNowTickMs] = useState(() => Date.now());

  const [outcome, setOutcome] = useState<{
    result: FinalExamResult;
    writingEval: WritingEvalResult | null;
    xpEarned: number;
    savedToCloud: boolean;
    issuedDateIso: string;
    isPreviewOnly: boolean;
    reviewItems?: ExamReviewItem[];
    modelAnswerEn?: string;
    certificateId?: string;
  } | null>(null);

  useEffect(() => {
    if (!cooldownUntil) return;
    const id = window.setInterval(() => setNowTickMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  const cooldownRemainingMin = cooldownUntil
    ? Math.max(0, Math.ceil((Date.parse(cooldownUntil) - nowTickMs) / 60_000))
    : 0;

  useEffect(() => {
    if (phase !== "taking") return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const effectivePrevious: PreviousExamSnapshot | null = isAuthenticated
    ? previousResult
    : guest.examResults[exam.cefr]
      ? {
          bestScore: guest.examResults[exam.cefr]!.bestScore,
          passed: guest.examResults[exam.cefr]!.passed,
          attempts: guest.examResults[exam.cefr]!.attempts,
          perSkillScores: guest.examResults[exam.cefr]!.perSkillScores,
          completedAt: guest.examResults[exam.cefr]!.completedAt,
        }
      : null;

  const totalSteps = activeQuestions.length + 1;
  const isWritingStep = stepIdx === activeQuestions.length;
  const currentQ = !isWritingStep ? activeQuestions[stepIdx] : undefined;
  const progressPct =
    phase === "results"
      ? 100
      : Math.round(((stepIdx + 1) / totalSteps) * 100);

  const liveWritingEval = evaluateWritingSubmission({
    text: writingText,
    minWords: exam.writingTask.minWords,
    requiredKeywords: exam.writingTask.requiredKeywords.map((k) => k.word),
  });

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const startFreshExam = () => {
    if (cooldownRemainingMin > 0) return;
    setActiveQuestions(
      shuffleClientArray(exam.questions).map((q) => ({
        ...q,
        options: shuffleClientArray(q.options),
      }))
    );
    setStepIdx(0);
    setSelectedByQuestionId({});
    setWritingText("");
    setShowPassage(true);
    setShowModelAnswer(false);
    setShowQuestionReview(false);
    setSubmitError(null);
    setSecondsLeft(exam.durationMinutes * 60);
    setOutcome(null);
    setPhase("taking");
  };

  const openSavedCertificate = () => {
    if (!effectivePrevious || !effectivePrevious.passed) return;
    const raw = effectivePrevious.perSkillScores ?? {};
    const fallback = effectivePrevious.bestScore;
    const perSkillScores: Record<FinalExamSkill, number> = {
      vocab: typeof raw.vocab === "number" ? raw.vocab : fallback,
      grammar: typeof raw.grammar === "number" ? raw.grammar : fallback,
      reading: typeof raw.reading === "number" ? raw.reading : fallback,
      listening: typeof raw.listening === "number" ? raw.listening : fallback,
      writing: typeof raw.writing === "number" ? raw.writing : fallback,
    };

    const sortedSkills = (Object.keys(perSkillScores) as FinalExamSkill[]).sort(
      (a, b) => perSkillScores[a] - perSkillScores[b]
    );
    const score = effectivePrevious.bestScore;
    const gradeSq =
      score >= 0.9
        ? "Shkëlqyeshëm"
        : score >= 0.8
          ? "Shumë mirë"
          : "Kaloi";

    setOutcome({
      result: {
        cefr: exam.cefr,
        nextCefr: getNextCefrLevel(exam.cefr),
        overallScore: score,
        passingScore: exam.passingScore,
        passed: true,
        gradeSq,
        perSkillScores,
        weakestSkill: sortedSkills[0] ?? "vocab",
        feedbackSq: `Certifikata ${exam.cefr} është aktivizuar me rezultatin më të lartë ${Math.round(score * 100)}%.`,
      },
      writingEval: null,
      xpEarned: exam.xp,
      savedToCloud: isAuthenticated,
      issuedDateIso: effectivePrevious.completedAt.slice(0, 10) || todayIso,
      isPreviewOnly: true,
      certificateId: effectivePrevious.certificateId,
    });
    setPhase("results");
  };

  const handleSubmitExam = async () => {
    if (isSaving || writingText.trim().length === 0) return;
    setIsSaving(true);
    setSubmitError(null);

    try {
      const res = await submitFinalExamAction({
        testId: exam.id,
        sessionId: sessionId ?? undefined,
        selectedAnswersById: selectedByQuestionId,
        writingText,
      });

      if (!res.result.passed && res.cooldownUntilIso) {
        setCooldownUntil(res.cooldownUntilIso);
        setNowTickMs(Date.now());
      }

      if (isAuthenticated) {
        setOutcome({
          result: res.result,
          writingEval: res.writingEval,
          xpEarned: res.xpEarned,
          savedToCloud: res.savedToCloud,
          issuedDateIso: todayIso,
          isPreviewOnly: false,
          reviewItems: res.reviewItems,
          modelAnswerEn: res.modelAnswerEn,
          certificateId: res.certificateId,
        });
      } else {
        const guestRes = recordGuestExamResult({
          testId: exam.id,
          cefr: exam.cefr,
          overallScore: res.result.overallScore,
          passed: res.result.passed,
          perSkillScores: res.result.perSkillScores,
          xp: exam.xp,
        });
        setOutcome({
          result: res.result,
          writingEval: res.writingEval,
          xpEarned: guestRes.xpEarned,
          savedToCloud: false,
          issuedDateIso: todayIso,
          isPreviewOnly: false,
          reviewItems: res.reviewItems,
          modelAnswerEn: res.modelAnswerEn,
          certificateId: res.certificateId,
        });
      }
      setPhase("results");
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Nuk u arrit të dorëzohej provimi. Provo sërish."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const answeredCount = Object.keys(selectedByQuestionId).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Link
          href="/exams"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Provimet
        </Link>

        <div className="flex items-center gap-2">
          {phase === "taking" && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-xs font-bold",
                secondsLeft === 0
                  ? "border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                  : "border-border/80 bg-card text-foreground"
              )}
            >
              <Clock className="h-3.5 w-3.5" />
              {secondsLeft === 0 ? "Koha kaloi" : formatClock(secondsLeft)}
            </span>
          )}

          <button
            type="button"
            onClick={toggleAccent}
            className="rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-bold"
          >
            {accent === "US" ? "EN · US" : "EN · UK"}
          </button>

          {phase === "taking" && (
            <span className="font-mono text-xs font-bold text-muted-foreground">
              {stepIdx + 1}/{totalSteps}
            </span>
          )}
        </div>
      </div>

      {phase === "taking" && <Progress value={progressPct} className="h-2.5" />}

      {phase === "intro" && (
        <Card className={cn("border bg-gradient-to-br", theme.cardBorder, theme.certBg)}>
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge className={cn("font-bold", theme.badge)}>
                Provim Final • {exam.cefr}
              </Badge>
              {effectivePrevious?.passed && (
                <Badge
                  variant="secondary"
                  className="bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 font-bold"
                >
                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                  Kaluar • {Math.round(effectivePrevious.bestScore * 100)}%
                </Badge>
              )}
            </div>

            <div className="space-y-1.5">
              <CardTitle className="text-xl font-extrabold leading-snug">
                {exam.titleSq}
              </CardTitle>
              <CardDescription className="text-sm text-foreground/80">
                {exam.subtitleSq}
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-border/70 bg-background/70 p-3 space-y-1">
                <span className="font-bold text-foreground flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" />4 Pjesë Objektive
                </span>
                <p className="text-muted-foreground">
                  4 Fjalor • 4 Gramatikë • 4 Lexim • 4 Dëgjim
                </p>
              </div>
              <div className="rounded-xl border border-border/70 bg-background/70 p-3 space-y-1">
                <span className="font-bold text-foreground flex items-center gap-1.5">
                  <PenLine className="h-3.5 w-3.5" />
                  Detyrë Shkrimi
                </span>
                <p className="text-muted-foreground">
                  Min. {exam.writingTask.minWords} fjalë me vlerësim automatik
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <Badge variant="outline">
                Kohëzgjatja: {exam.durationMinutes} min
              </Badge>
              <Badge variant="outline">
                Pragu: {Math.round(exam.passingScore * 100)}%
              </Badge>
              <Badge variant="outline" className={theme.accentText}>
                +{exam.xp} XP në kalim
              </Badge>
            </div>

            <div className="rounded-xl border border-border/70 bg-background/75 p-3.5 text-xs space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                {exam.certificateTitleSq}
              </p>
              <p className="text-muted-foreground">
                Kandidati: <span className="font-semibold text-foreground">{learnerName}</span>
              </p>
            </div>

            <div className="grid gap-2">
              {cooldownRemainingMin > 0 && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200">
                  Mund ta riprovosh provimin pas {formatCooldownSq(cooldownRemainingMin)}. Përdor këtë kohë për të rishikuar mësimet e nivelit {exam.cefr}.
                </div>
              )}

              <Button
                type="button"
                size="lg"
                disabled={cooldownRemainingMin > 0}
                onClick={startFreshExam}
                className={cn("w-full h-11 font-bold", theme.primaryBtn)}
              >
                {cooldownRemainingMin > 0
                  ? `Riprovo pas ${formatCooldownSq(cooldownRemainingMin)}`
                  : "Nis Provimin Final"}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>

              {effectivePrevious?.passed && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={openSavedCertificate}
                  className="w-full h-11 font-semibold"
                >
                  <Award className="mr-2 h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Shiko Certifikatën
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {phase === "taking" && !isWritingStep && currentQ && (
        <div className="space-y-4">
          {currentQ.skill === "reading" && (
            <Card className="border-emerald-500/35 bg-emerald-50/40 dark:bg-emerald-950/20">
              <CardHeader className="p-3.5 pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Pjesa e Leximit • {exam.cefr}
                    </p>
                    <CardTitle className="text-sm font-bold truncate">
                      {exam.readingPassage.titleEn}
                    </CardTitle>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPassage((s) => !s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-background px-2.5 py-1 text-xs font-semibold shrink-0"
                  >
                    {showPassage ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Fshih tekstin
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Shfaq tekstin
                      </>
                    )}
                  </button>
                </div>
              </CardHeader>
              {showPassage && (
                <CardContent className="p-3.5 pt-1">
                  <p className="text-sm leading-relaxed text-foreground/90">
                    {exam.readingPassage.textEn}
                  </p>
                </CardContent>
              )}
            </Card>
          )}

          <Card className="border-border/80">
            <CardHeader className="pb-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary" className="text-xs font-bold">
                  {exam.cefr} • {skillLabelsSq[currentQ.skill]}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Përgjigjur: {answeredCount}/{activeQuestions.length}
                </span>
              </div>
              <CardTitle className="text-base sm:text-lg leading-snug">
                {currentQ.promptSq}
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-4">
              {currentQ.contextEn && (
                <div className="rounded-xl border border-border/70 bg-muted/40 p-3 text-sm font-medium">
                  {currentQ.contextEn}
                </div>
              )}

              {currentQ.skill === "listening" && currentQ.audioTextEn && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      speakEnglish(currentQ.audioTextEn!, {
                        accent,
                        rate: 1,
                      })
                    }
                    className="flex-1 min-w-[135px]"
                  >
                    <Headphones className="mr-2 h-4 w-4 text-sky-600 dark:text-sky-400" />
                    Dëgjo (1.0x)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      speakEnglish(currentQ.audioTextEn!, {
                        accent,
                        rate: 0.78,
                      })
                    }
                    className="flex-1 min-w-[135px]"
                  >
                    <Volume2 className="mr-2 h-4 w-4 text-amber-600 dark:text-amber-400" />
                    Ngadalë (0.8x)
                  </Button>
                </div>
              )}

              <div className="grid gap-2">
                {currentQ.options.map((opt, idx) => {
                  const selected = selectedByQuestionId[currentQ.id] === opt;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setSelectedByQuestionId((prev) => ({
                          ...prev,
                          [currentQ.id]: opt,
                        }))
                      }
                      className={cn(
                        "w-full rounded-xl border px-3.5 py-3 text-left text-sm font-medium transition-colors",
                        selected
                          ? cn("font-semibold", theme.selectedOpt)
                          : "border-border/70 hover:bg-muted/50"
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={stepIdx === 0}
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                >
                  <ArrowLeft className="mr-1.5 h-4 w-4" />
                  Mbrapa
                </Button>

                <Button
                  type="button"
                  disabled={!selectedByQuestionId[currentQ.id]}
                  onClick={() => setStepIdx((i) => i + 1)}
                  className={cn("font-bold", theme.primaryBtn)}
                >
                  {stepIdx === activeQuestions.length - 1
                    ? "Kalo te Shkrimi"
                    : "Vazhdo"}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {phase === "taking" && isWritingStep && (
        <Card className="border-border/80">
          <CardHeader className="pb-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="secondary" className="text-xs font-bold">
                {exam.cefr} • Shkrimi (Pjesa Finale)
              </Badge>
              <Badge
                variant="outline"
                className={cn(
                  "font-mono text-xs font-bold",
                  liveWritingEval.wordCount >= exam.writingTask.minWords
                    ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                    : ""
                )}
              >
                {liveWritingEval.wordCount} / {exam.writingTask.minWords} fjalë
              </Badge>
            </div>
            <CardTitle className="text-lg">
              {exam.writingTask.titleSq}
            </CardTitle>
            <CardDescription className="text-sm text-foreground/85">
              {exam.writingTask.promptSq}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground">
                Fjalët/strukturat e kërkuara:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {exam.writingTask.requiredKeywords.map((kw) => {
                  const found = writingText
                    .toLowerCase()
                    .includes(kw.word.toLowerCase());
                  return (
                    <Badge
                      key={kw.word}
                      variant="outline"
                      className={cn(
                        "text-[11px]",
                        found
                          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-bold"
                          : "text-muted-foreground"
                      )}
                    >
                      {found ? "✓ " : ""}
                      {kw.labelSq}
                    </Badge>
                  );
                })}
              </div>
            </div>

            <textarea
              value={writingText}
              onChange={(e) => setWritingText(e.target.value)}
              placeholder="Shkruaj përgjigjen tënde në anglisht këtu..."
              rows={6}
              className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />

            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setStepIdx(activeQuestions.length - 1)}
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Mbrapa
              </Button>

              <Button
                type="button"
                disabled={isSaving || writingText.trim().length === 0}
                onClick={handleSubmitExam}
                className={cn("font-bold", theme.primaryBtn)}
              >
                {isSaving ? "Duke vlerësuar..." : "Dorëzo Provimin Final"}
              </Button>
            </div>
            {submitError && (
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
                {submitError}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {phase === "results" && outcome && (
        <div className="space-y-4">
          {outcome.result.passed ? (
            <Card
              className={cn(
                "border-2 bg-gradient-to-br shadow-md print:shadow-none print:border-2",
                theme.cardBorder,
                theme.certBg
              )}
            >
              <CardHeader className="text-center space-y-2 pb-3">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  <ShieldCheck className="h-8 w-8" />
                </div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-700 dark:text-amber-400">
                  CERTIFIKATË PËRFUNDIMI ALENG
                </p>
                <CardTitle className="text-xl font-extrabold leading-snug">
                  {exam.certificateTitleSq}
                </CardTitle>
                <p className="text-sm font-bold text-foreground">
                  Lëshuar për: <span className="underline decoration-amber-500/60">{learnerName}</span>
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Badge className={cn("font-bold", theme.badge)}>
                    {outcome.result.gradeSq} •{" "}
                    {Math.round(outcome.result.overallScore * 100)}%
                  </Badge>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {outcome.certificateId
                      ? `ID: ${outcome.certificateId.slice(0, 8).toUpperCase()}`
                      : `ALENG-${exam.cefr}-${outcome.issuedDateIso.replace(/-/g, "")}`}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-0 text-center space-y-3">
                <p className="text-xs text-muted-foreground">
                  {outcome.result.feedbackSq}
                </p>
                {!outcome.isPreviewOnly && (
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    <Sparkles className="h-3.5 w-3.5" />+{outcome.xpEarned} XP •{" "}
                    {outcome.savedToCloud ? "Ruajtur në llogari" : "Ruajtur lokalisht"}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1 print:hidden">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => window.print()}
                    className="font-semibold"
                  >
                    <Printer className="mr-1.5 h-3.5 w-3.5" />
                    Printo / Ruaj PDF
                  </Button>
                  {outcome.certificateId && (
                    <Link
                      href={`/verify/${outcome.certificateId}`}
                      className={cn(
                        buttonVariants({ variant: "secondary", size: "sm" }),
                        "font-semibold"
                      )}
                    >
                      <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                      Verifiko online
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-amber-500/45 bg-amber-50/60 dark:bg-amber-950/25">
              <CardHeader className="text-center pb-3 space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-400">
                  <BookOpen className="h-6 w-6" />
                </div>
                <CardTitle className="text-xl font-extrabold">
                  Rezultati: {Math.round(outcome.result.overallScore * 100)}% (
                  {outcome.result.gradeSq})
                </CardTitle>
                <CardDescription className="text-sm text-foreground/85">
                  {outcome.result.feedbackSq}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 text-center">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />+{outcome.xpEarned} XP për
                  përpjekjen
                </div>
              </CardContent>
            </Card>
          )}

          {/* 5-Skill Breakdown */}
          <Card className="border-border/80 print:hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold">
                Pasqyra sipas 5 aftësive
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(
                ["vocab", "grammar", "reading", "listening", "writing"] as const
              ).map((sk) => {
                const pct = Math.round(outcome.result.perSkillScores[sk] * 100);
                return (
                  <div key={sk} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{skillLabelsSq[sk]}</span>
                      <span>{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Writing Feedback Card */}
          {outcome.writingEval && (
            <Card className="border-border/80 print:hidden">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold">
                  Vlerësimi i Shkrimit ({Math.round(outcome.writingEval.score * 100)}%)
                </CardTitle>
                <CardDescription className="text-xs">
                  {outcome.writingEval.wordCount} fjalë •{" "}
                  {outcome.writingEval.summarySq}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {outcome.writingEval.issues.length > 0 && (
                  <div className="space-y-1.5">
                    {outcome.writingEval.issues.map((issue) => (
                      <div
                        key={issue.code}
                        className="rounded-lg border border-amber-500/40 bg-amber-50/60 dark:bg-amber-950/20 p-2.5 text-xs"
                      >
                        <p className="font-bold text-amber-900 dark:text-amber-300">
                          Kujdes: &ldquo;{issue.match}&rdquo;
                        </p>
                        <p className="text-muted-foreground">
                          {issue.suggestionSq}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {outcome.modelAnswerEn && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowModelAnswer((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      {showModelAnswer ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" />
                          Fshih modelin e përgjigjes
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" />
                          Shfaq model përgjigjeje (EN)
                        </>
                      )}
                    </button>

                    {showModelAnswer && (
                      <div className="rounded-xl border border-border/70 bg-muted/40 p-3 text-xs leading-relaxed">
                        {outcome.modelAnswerEn}
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Full Answer Review (only when passed) */}
          {!outcome.isPreviewOnly && (
            <Card className="border-border/80 print:hidden">
              <CardHeader className="p-3.5">
                <button
                  type="button"
                  onClick={() => setShowQuestionReview((v) => !v)}
                  className="flex w-full items-center justify-between text-left text-sm font-bold"
                >
                  <span>
                    {outcome.result.passed
                      ? `Shiko korrigjimin e ${activeQuestions.length} pyetjeve`
                      : "Detajet e korrigjimit"}
                  </span>
                  {showQuestionReview ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              </CardHeader>

              {showQuestionReview && (
                <CardContent className="space-y-2.5 pt-0">
                  {!outcome.result.passed ? (
                    <p className="text-xs text-muted-foreground rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5">
                      Për të parandaluar mësimin përmendësh, përgjigjet e pyetjeve individuale nuk shfaqen kur provimi nuk kalohet. Fokusoju te aftësia më e dobët ({skillLabelsSq[outcome.result.weakestSkill]}) dhe riprovo pas 24 orësh.
                    </p>
                  ) : (
                    activeQuestions.map((q, idx) => {
                      const rev = outcome.reviewItems?.find((r) => r.id === q.id);
                      const pickedText =
                        rev?.pickedText ?? selectedByQuestionId[q.id];
                      const ok = rev?.correct ?? false;
                      return (
                        <div
                          key={q.id}
                          className={cn(
                            "rounded-xl border p-3 text-xs space-y-1",
                            ok
                              ? "border-emerald-500/35 bg-emerald-50/40 dark:bg-emerald-950/20"
                              : "border-rose-500/35 bg-rose-50/40 dark:bg-rose-950/20"
                          )}
                        >
                          <p className="font-bold flex items-center gap-1.5">
                            {ok ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                            )}
                            <span>
                              {idx + 1}. {q.promptSq}
                            </span>
                          </p>
                          {pickedText && (
                            <p
                              className={
                                ok
                                  ? "text-emerald-800 dark:text-emerald-300"
                                  : "text-rose-800 dark:text-rose-300"
                              }
                            >
                              Zgjedhja jote: {pickedText}
                            </p>
                          )}
                          {rev?.correctOptionText && (
                            <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                              E saktë: {rev.correctOptionText}
                            </p>
                          )}
                          {rev?.explanationSq && (
                            <p className="text-muted-foreground">
                              {rev.explanationSq}
                            </p>
                          )}
                        </div>
                      );
                    })
                  )}
                </CardContent>
              )}
            </Card>
          )}

          {/* Footer CTAs */}
          <div className="grid gap-2 print:hidden">
            {outcome.result.passed && outcome.result.nextCefr && (
              <Link
                href={`/learn?level=${outcome.result.nextCefr}`}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "w-full h-11 font-bold",
                  theme.primaryBtn
                )}
              >
                Vazhdo te Niveli {outcome.result.nextCefr}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            )}

            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={cooldownRemainingMin > 0}
              onClick={startFreshExam}
              className="w-full h-11 font-semibold"
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              {cooldownRemainingMin > 0
                ? `Riprovo pas ${formatCooldownSq(cooldownRemainingMin)}`
                : "Riprovo Provimin"}
            </Button>

            <Link
              href="/exams"
              className={cn(
                buttonVariants({ variant: "ghost", size: "lg" }),
                "w-full h-11 font-semibold"
              )}
            >
              Kthehu te Provimet
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
