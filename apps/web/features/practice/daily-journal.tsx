"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookText,
  CheckCircle2,
  PenLine,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { CefrLevel } from "@aleng/content";
import {
  submitJournalEntryAction,
  type SubmitJournalResult,
} from "@/features/practice/actions";
import { speakEnglish } from "@/lib/speech/tts";
import {
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface DailyJournalProps {
  dayIndex: number;
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
}

const JOURNAL_PROMPTS = [
  {
    id: "jp-1",
    titleSq: "Dita e sotme në 4 fjali",
    promptSq:
      "Përshkruaj çfarë bëre sot në mëngjes, një gjë të dobishme që mësove dhe çfarë planifikon për nesër.",
  },
  {
    id: "jp-2",
    titleSq: "Një zakon që po ndërtoj",
    promptSq:
      "Shkruaj për një zakon të ri (p.sh. anglishtja, sporti, leximi) dhe pse të ndihmon në punë ose shkollë.",
  },
  {
    id: "jp-3",
    titleSq: "Libri, filmi ose podkasti i preferuar",
    promptSq:
      "Shpjego në anglisht pse do t'ia rekomandoje një miku një film, libër ose podkast të fundit.",
  },
  {
    id: "jp-4",
    titleSq: "Një sfidë në punë apo studime",
    promptSq:
      "Si e zgjidhe një problem ose afat të ngjeshur kohët e fundit? Çfarë mësove prej tij?",
  },
  {
    id: "jp-5",
    titleSq: "Një vend i bukur për t'u vizituar",
    promptSq:
      "Përshkruaj një qytet ose plazh në Shqipëri/Kosovë apo jashtë saj për një turist të huaj.",
  },
  {
    id: "jp-6",
    titleSq: "Teknologjia dhe vëmendja",
    promptSq:
      "Si e përdor telefonin dhe kompjuterin në mënyrë të shëndetshme pa humbur kohën?",
  },
];

const CEFR_OPTIONS: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

interface TutorUpgradeResponse {
  provider: string;
  praiseSq: string;
  correctedEn: string;
  naturalUpgradeEn: string;
  tipsSq: string[];
}

export function DailyJournal({
  dayIndex,
  isAuthenticated,
  initialAccent,
}: DailyJournalProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const initialPrompt =
    JOURNAL_PROMPTS[dayIndex % JOURNAL_PROMPTS.length] ?? JOURNAL_PROMPTS[0]!;
  const [selectedPromptId, setSelectedPromptId] = useState(initialPrompt.id);
  const [cefr, setCefr] = useState<CefrLevel>("B1");
  const [text, setText] = useState("");
  const [styleResult, setStyleResult] = useState<SubmitJournalResult | null>(
    null
  );
  const [tutorUpgrade, setTutorUpgrade] = useState<TutorUpgradeResponse | null>(
    null
  );
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCoaching, setIsCoaching] = useState(false);

  const activePrompt =
    JOURNAL_PROMPTS.find((p) => p.id === selectedPromptId) ?? initialPrompt;
  const wordCount = text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0;

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) saveGuestPrefs({ accentPref: next });
  };

  const handleAnalyze = async () => {
    if (text.trim().length < 5 || isAnalyzing) return;
    setIsAnalyzing(true);
    try {
      const res = await submitJournalEntryAction({ text, cefr });
      setStyleResult(res);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAiCoach = async () => {
    if (text.trim().length < 5 || isCoaching) return;
    setIsCoaching(true);
    setTutorError(null);
    try {
      const res = await fetch("/api/ai/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "writing",
          cefr,
          promptSq: activePrompt.promptSq,
          userText: text,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTutorError(data.error ?? "Nuk u arrit të lidhet me AI Coach.");
        return;
      }
      setTutorUpgrade(data as TutorUpgradeResponse);
    } catch {
      setTutorError("Gabim rrjeti gjatë lidhjes me AI Coach.");
    } finally {
      setIsCoaching(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/practice"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "gap-1.5 -ml-2"
          )}
        >
          <ArrowLeft className="size-4" />
          Praktiko Aftësitë
        </Link>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={toggleAccent}
          className="gap-1.5"
        >
          <Volume2 className="size-4" />
          Theksi: {accent}
        </Button>
      </div>

      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full mb-2">
          <PenLine className="size-3.5" />
          Ditari Ditor + Analizues Stili (Hemingway &amp; BeLikeNative)
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Shkruaj lirshëm dhe zbulo kalket shqip–anglisht
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Analizuesi kontrollon fjalitë e gjata, formën pësore, ndajfoljet e
          dobëta dhe shprehjet tipike të përkthyera fjalë për fjale nga shqipja.
        </p>
      </div>

      {/* Prompt Picker */}
      <div className="flex flex-wrap gap-1.5">
        {JOURNAL_PROMPTS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setSelectedPromptId(p.id);
              setStyleResult(null);
              setTutorUpgrade(null);
            }}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs border transition-colors",
              selectedPromptId === p.id
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-semibold"
                : "bg-card border-border text-muted-foreground hover:bg-muted"
            )}
          >
            {p.titleSq}
          </button>
        ))}
      </div>

      {/* Journal Editor Card */}
      <Card className="bg-card/90">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base sm:text-lg flex items-center gap-2">
              <BookText className="size-4 text-emerald-600" />
              {activePrompt.titleSq}
            </CardTitle>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Synimi:</span>
              {CEFR_OPTIONS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setCefr(lvl)}
                  className={cn(
                    "px-2 py-0.5 rounded-md text-[11px] font-bold border transition-colors",
                    cefr === lvl
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-card border-border text-muted-foreground"
                  )}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground pt-1">
            {activePrompt.promptSq}
          </p>
        </CardHeader>

        <CardContent className="space-y-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            placeholder="Shkruaj paragrafin tënd në anglisht këtu (p.sh. 30–80 fjalë)..."
            className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm sm:text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Numri i fjalëve:{" "}
              <strong className="text-foreground">{wordCount}</strong>{" "}
              {wordCount >= 30 ? "(+20 XP)" : "(30+ fjalë për +20 XP)"}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={text.trim().length < 5 || isAnalyzing}
                onClick={handleAnalyze}
                className="gap-1.5"
              >
                <CheckCircle2 className="size-4" />
                {isAnalyzing ? "Duke analizuar..." : "Analizo stilin & ruaj"}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={text.trim().length < 5 || isCoaching}
                onClick={handleAiCoach}
                className="gap-1.5"
              >
                <Sparkles className="size-4 text-sky-500" />
                {isCoaching ? "Duke pyetur AI..." : "Përmirëso me AI Coach"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Style Analysis Report */}
      {styleResult && (
        <Card className="border-emerald-500/35 bg-card/90">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base sm:text-lg">
                Raporti i Stilit dhe Qartësisë
              </CardTitle>
              <div className="flex items-center gap-2">
                <Badge className="text-xs">
                  Qartësia: {styleResult.analysis.clarityScore}/100
                </Badge>
                <Badge variant="secondary">+{styleResult.xpEarned} XP</Badge>
              </div>
            </div>
            <p className="text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-300">
              {styleResult.analysis.readabilityLabelSq}
            </p>
            <p className="text-xs text-muted-foreground">
              {styleResult.analysis.summarySq}
            </p>
          </CardHeader>

          <CardContent className="space-y-3 text-xs sm:text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-xl border border-border p-2.5 bg-background/60">
                <div className="text-muted-foreground text-[11px]">Fjalë / Fjali</div>
                <div className="font-bold text-base">
                  {styleResult.analysis.avgWordsPerSentence}
                </div>
              </div>
              <div className="rounded-xl border border-border p-2.5 bg-background/60">
                <div className="text-muted-foreground text-[11px]">Kalke shqip</div>
                <div className="font-bold text-base text-amber-600">
                  {styleResult.analysis.albanianCalques.length}
                </div>
              </div>
              <div className="rounded-xl border border-border p-2.5 bg-background/60">
                <div className="text-muted-foreground text-[11px]">Fjali të gjata</div>
                <div className="font-bold text-base">
                  {styleResult.analysis.longSentences.length}
                </div>
              </div>
              <div className="rounded-xl border border-border p-2.5 bg-background/60">
                <div className="text-muted-foreground text-[11px]">Forma pësore</div>
                <div className="font-bold text-base">
                  {styleResult.analysis.passiveVoices.length}
                </div>
              </div>
            </div>

            {styleResult.analysis.albanianCalques.length > 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/25 p-3 space-y-2">
                <p className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="size-4" />
                  Kujdes nga përkthimi shqip–anglisht (BeLikeNative):
                </p>
                {styleResult.analysis.albanianCalques.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg bg-background/80 p-2 border border-border/60 space-y-0.5 text-xs"
                  >
                    <p>
                      <span className="line-through text-rose-600 dark:text-rose-400">
                        {c.matched}
                      </span>{" "}
                      →{" "}
                      <strong className="text-emerald-700 dark:text-emerald-300">
                        {c.fixEn}
                      </strong>
                    </p>
                    <p className="text-muted-foreground">{c.explanationSq}</p>
                  </div>
                ))}
              </div>
            )}

            {styleResult.analysis.longSentences.length > 0 && (
              <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 space-y-1">
                <p className="font-bold text-sky-700 dark:text-sky-300 text-xs">
                  Fjali të gjata (22+ fjalë — ndaji në dy fjali më të qarta):
                </p>
                {styleResult.analysis.longSentences.map((s, i) => (
                  <p key={i} className="text-xs text-muted-foreground italic">
                    &ldquo;{s}&rdquo;
                  </p>
                ))}
              </div>
            )}

            {styleResult.analysis.passiveVoices.length > 0 && (
              <p className="text-xs text-muted-foreground">
                <strong>Forma pësore (provo formën aktive):</strong>{" "}
                {styleResult.analysis.passiveVoices.join(", ")}
              </p>
            )}

            {styleResult.analysis.weakAdverbs.length > 0 && (
              <p className="text-xs text-muted-foreground">
                <strong>Ndajfolje të përsëritura:</strong>{" "}
                {styleResult.analysis.weakAdverbs.join(", ")}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {tutorError && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {tutorError}
        </div>
      )}

      {/* Optional Gemini AI Coach Upgrade */}
      {tutorUpgrade && (
        <Card className="border-sky-500/35 bg-sky-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="size-4 text-sky-500" />
              Përmirësimi nga AI Coach
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs sm:text-sm">
            <p className="font-medium text-foreground">{tutorUpgrade.praiseSq}</p>
            <div className="rounded-xl bg-background/80 border border-border p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Versioni i korrigjuar &amp; natyral:
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    speakEnglish(tutorUpgrade.naturalUpgradeEn, { accent })
                  }
                  className="h-7 px-2 text-xs gap-1"
                >
                  <Volume2 className="size-3.5" />
                  Dëgjo
                </Button>
              </div>
              <p className="text-sm font-medium">
                {tutorUpgrade.naturalUpgradeEn}
              </p>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-muted-foreground text-xs">
              {tutorUpgrade.tipsSq.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
