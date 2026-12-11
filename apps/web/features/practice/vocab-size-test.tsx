"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { CefrLevel } from "@aleng/content";
import {
  saveGlossaryWordToSrsAction,
  submitVocabTestAction,
  type SubmitVocabTestResult,
} from "@/features/practice/actions";
import {
  addGuestSrsItem,
  makeSrsCardKey,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { speakEnglish, stopSpeaking } from "@/lib/speech/tts";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface VocabTestWord {
  id: string;
  lemma: string;
  cefr: CefrLevel;
  ipaUs: string;
  ipaUk: string;
  meaningSq: string;
}

interface VocabSizeTestProps {
  words: VocabTestWord[];
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
  serverSavedVocabIds: string[];
}

export function VocabSizeTest({
  words,
  isAuthenticated,
  initialAccent,
  serverSavedVocabIds,
}: VocabSizeTestProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [step, setStep] = useState<1 | 2>(1);
  const [knownMap, setKnownMap] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<SubmitVocabTestResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedVocabIds, setSavedVocabIds] =
    useState<string[]>(serverSavedVocabIds);
  const [isSavingSrs, startSrsTransition] = useTransition();

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const half = Math.ceil(words.length / 2);
  const stepWords = step === 1 ? words.slice(0, half) : words.slice(half);

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const toggleWord = (id: string) => {
    setKnownMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isSaved = (id: string) =>
    isAuthenticated
      ? savedVocabIds.includes(id)
      : Boolean(guest.srsCards[makeSrsCardKey("vocab", id)]);

  const handleSaveWord = (id: string) => {
    if (!isAuthenticated) {
      addGuestSrsItem("vocab", id);
      return;
    }
    startSrsTransition(async () => {
      const res = await saveGlossaryWordToSrsAction({
        itemId: id,
        itemType: "vocab",
      });
      if (res.saved) {
        setSavedVocabIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      }
    });
  };

  const unknownWords = words.filter((w) => !knownMap[w.id]);

  const handleSaveTop5 = () => {
    const toSave = unknownWords.filter((w) => !isSaved(w.id)).slice(0, 5);
    if (toSave.length === 0) return;
    if (!isAuthenticated) {
      for (const w of toSave) addGuestSrsItem("vocab", w.id);
      return;
    }
    startSrsTransition(async () => {
      const savedNow: string[] = [];
      for (const w of toSave) {
        const res = await saveGlossaryWordToSrsAction({
          itemId: w.id,
          itemType: "vocab",
        });
        if (res.saved) savedNow.push(w.id);
      }
      if (savedNow.length > 0) {
        setSavedVocabIds((prev) => Array.from(new Set([...prev, ...savedNow])));
      }
    });
  };

  const handleSubmitTest = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const responses = words.map((w) => ({
        id: w.id,
        cefr: w.cefr,
        known: Boolean(knownMap[w.id]),
      }));
      const res = await submitVocabTestAction({ responses });
      setResult(res);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setKnownMap({});
    setStep(1);
    setResult(null);
  };

  const knownCount = words.filter((w) => knownMap[w.id]).length;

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
          <Award className="size-3.5" />
          Test Your Vocab (Matës Fjalori A1–C2)
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Sa fjalë angleze njeh realisht?
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Zgjidh sinqerisht vetëm fjalët që i kupton me siguri — algoritmi
          vlerëson fjalorin tënd të përgjithshëm dhe nivelin CEFR.
        </p>
      </div>

      {result ? (
        <div className="space-y-4">
          <Card className="border-emerald-500/35 bg-gradient-to-br from-emerald-500/10 via-card to-card">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles className="size-5 text-emerald-500" />
                  Madhësia e vlerësuar e fjalorit
                </CardTitle>
                <Badge variant="secondary">+{result.xpEarned} XP</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl sm:text-4xl font-extrabold text-emerald-700 dark:text-emerald-300">
                  ~{result.estimate.estimatedWords.toLocaleString("en-US")} fjalë
                </span>
                <Badge className="text-sm px-3 py-0.5">
                  Niveli i vlerësuar: {result.estimate.estimatedCefr}
                </Badge>
              </div>

              <p className="text-sm text-foreground/90 leading-relaxed">
                {result.estimate.feedbackSq}
              </p>

              {/* Band Breakdown */}
              <div className="space-y-2 pt-1">
                {result.estimate.bands.map((band) => (
                  <div key={band.cefr} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span>
                        {band.cefr} ({band.known}/{band.total} fjalë)
                      </span>
                      <span>{band.percent}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${band.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleReset}
                  className="gap-1.5"
                >
                  <RotateCcw className="size-4" />
                  Bëj testin përsëri
                </Button>
                <Link
                  href="/review"
                  className={cn(
                    buttonVariants({ variant: "default" }),
                    "gap-1.5"
                  )}
                >
                  Hap Përsëritjen SRS
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </CardContent>
          </Card>

          {unknownWords.length > 0 && (
            <Card className="bg-card/85">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    Fjalët e pashënuara për t&apos;u mësuar ({unknownWords.length})
                  </CardTitle>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSaveTop5}
                    disabled={isSavingSrs}
                    className="gap-1.5 text-xs"
                  >
                    <BookmarkPlus className="size-3.5" />
                    Shto 5 fjalët kryesore në SRS
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2">
                {unknownWords.map((w) => {
                  const saved = isSaved(w.id);
                  const ipa = accent === "UK" ? w.ipaUk : w.ipaUs;
                  return (
                    <div
                      key={w.id}
                      className="rounded-xl border border-border bg-background/60 p-3 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-sm">{w.lemma}</span>
                          <span className="text-[11px] font-mono text-muted-foreground">
                            {ipa}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {w.cefr}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {w.meaningSq}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          aria-label={`Dëgjo ${w.lemma}`}
                          onClick={() =>
                            speakEnglish(w.lemma, { accent, rate: 0.95 })
                          }
                        >
                          <Volume2 className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant={saved ? "secondary" : "outline"}
                          size="sm"
                          disabled={saved || isSavingSrs}
                          onClick={() => handleSaveWord(w.id)}
                          className="h-8 px-2 text-xs gap-1"
                        >
                          {saved ? (
                            <>
                              <BookmarkCheck className="size-3.5 text-emerald-600" />
                              Në SRS
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="size-3.5" />+ SRS
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <Card className="bg-card/90">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base sm:text-lg">
                Hapi {step} nga 2:{" "}
                {step === 1
                  ? "Fjalori Bazë & Mesatar (A1–B1)"
                  : "Fjalori i Avancuar & Akademik (B2–C2)"}
              </CardTitle>
              <Badge variant="outline">
                Të njohura: {knownCount} / {words.length}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {stepWords.map((w) => {
                const checked = Boolean(knownMap[w.id]);
                return (
                  <div
                    key={w.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => toggleWord(w.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleWord(w.id);
                      }
                    }}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-all cursor-pointer select-none flex flex-col justify-between gap-2 min-h-[76px]",
                      checked
                        ? "border-emerald-500/60 bg-emerald-500/15 shadow-sm"
                        : "border-border bg-background/70 hover:bg-muted/60"
                    )}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="font-bold text-sm leading-tight break-words min-w-0">
                        {w.lemma}
                      </span>
                      <span
                        className={cn(
                          "size-5 rounded-md border flex items-center justify-center shrink-0",
                          checked
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "border-muted-foreground/30"
                        )}
                      >
                        {checked && <Check className="size-3.5" />}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-semibold text-muted-foreground">
                        {w.cefr}
                      </span>
                      <button
                        type="button"
                        aria-label={`Dëgjo ${w.lemma}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          speakEnglish(w.lemma, { accent, rate: 0.95 });
                        }}
                        className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted"
                      >
                        <Volume2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {step === 2 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  className="gap-1.5"
                >
                  <ArrowLeft className="size-4" />
                  Kthehu te Hapi 1
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Prek çdo fjalë që e njeh me siguri.
                </span>
              )}

              {step === 1 ? (
                <Button
                  type="button"
                  onClick={() => setStep(2)}
                  className="gap-1.5"
                >
                  Vazhdo te Hapi 2
                  <ArrowRight className="size-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmitTest}
                  className="gap-1.5"
                >
                  <Sparkles className="size-4" />
                  {isSubmitting
                    ? "Duke llogaritur..."
                    : "Llogarit fjalorin tim (+25 XP)"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
