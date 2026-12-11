"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Languages,
  Mic,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import type { ShadowingClip } from "@aleng/content";
import {
  saveGlossaryWordToSrsAction,
  submitShadowingAction,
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

interface ShadowingStudioProps {
  clips: ShadowingClip[];
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
  serverSavedPhraseIds: string[];
}

type CefrFilter = "all" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
const CEFR_FILTERS: CefrFilter[] = ["all", "A1", "A2", "B1", "B2", "C1", "C2"];

export function ShadowingStudio({
  clips,
  isAuthenticated,
  initialAccent,
  serverSavedPhraseIds,
}: ShadowingStudioProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [cefrFilter, setCefrFilter] = useState<CefrFilter>("all");
  const [selectedClipId, setSelectedClipId] = useState<string>(
    clips[0]?.id ?? ""
  );
  const [rate, setRate] = useState<0.8 | 1>(1);
  const [showTranslations, setShowTranslations] = useState(true);
  const [showStress, setShowStress] = useState(true);
  const [practicedMap, setPracticedMap] = useState<Record<string, boolean>>({});
  const [savedPhraseIds, setSavedPhraseIds] =
    useState<string[]>(serverSavedPhraseIds);
  const [isSavingSrs, startSrsTransition] = useTransition();

  // Audio recording per line
  const [recordingLineId, setRecordingLineId] = useState<string | null>(null);
  const [recordings, setRecordings] = useState<Record<string, string>>({});
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingsRef = useRef<Record<string, string>>({});

  const [sessionResult, setSessionResult] = useState<{
    xpEarned: number;
    scorePercent: number;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    recordingsRef.current = recordings;
  }, [recordings]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      for (const url of Object.values(recordingsRef.current)) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const filtered = useMemo(
    () =>
      cefrFilter === "all"
        ? clips
        : clips.filter((c) => c.cefr === cefrFilter),
    [clips, cefrFilter]
  );

  const current =
    filtered.find((c) => c.id === selectedClipId) ?? filtered[0];

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const selectClip = (clipId: string) => {
    stopSpeaking();
    setSelectedClipId(clipId);
    setPracticedMap({});
    setSessionResult(null);
    setMicError(null);
  };

  const isPhraseSaved = (id: string) =>
    isAuthenticated
      ? savedPhraseIds.includes(id)
      : Boolean(guest.srsCards[makeSrsCardKey("phrase", id)]);

  const handleSaveLine = (srsId: string) => {
    if (!isAuthenticated) {
      addGuestSrsItem("phrase", srsId);
      return;
    }
    startSrsTransition(async () => {
      const res = await saveGlossaryWordToSrsAction({
        itemId: srsId,
        itemType: "phrase",
      });
      if (res.saved) {
        setSavedPhraseIds((prev) =>
          prev.includes(srsId) ? prev : [...prev, srsId]
        );
      }
    });
  };

  const stopActiveRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    setRecordingLineId(null);
  };

  const toggleRecordLine = async (lineId: string) => {
    setMicError(null);
    if (recordingLineId === lineId) {
      stopActiveRecording();
      return;
    }
    if (recordingLineId) {
      stopActiveRecording();
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicError(
        "Shfletuesi juaj nuk e mbështet regjistrimin e mikrofonit. Mund të dëgjoni zërin AI dhe ta përsërisni me zë."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, {
          type: recorder.mimeType || "audio/webm",
        });
        const nextUrl = URL.createObjectURL(blob);
        setRecordings((prev) => {
          const old = prev[lineId];
          if (old) URL.revokeObjectURL(old);
          return { ...prev, [lineId]: nextUrl };
        });
        setPracticedMap((prev) => ({ ...prev, [lineId]: true }));
        setRecordingLineId(null);
      };

      recorder.start();
      setRecordingLineId(lineId);
    } catch {
      setMicError(
        "Nuk u dha leja e mikrofonit ose mikrofoni nuk u gjet. Kontrolloni lejet e shfletuesit."
      );
      setRecordingLineId(null);
    }
  };

  if (!current) return null;

  const practicedCount = current.lines.filter(
    (l) => practicedMap[l.id]
  ).length;

  const handleFinishSession = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await submitShadowingAction({
        clipId: current.id,
        practicedLines: Math.max(1, practicedCount),
      });
      setSessionResult({
        xpEarned: res.xpEarned,
        scorePercent: res.scorePercent ?? 100,
      });
    } finally {
      setIsSubmitting(false);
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
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full mb-2">
          <Mic className="size-3.5" />
          Shadowing Mode (Imitim Real-Time)
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Dëgjo AI, regjistro veten dhe krahaso
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Ndiq guidën e theksimit (rrokjet me SHKRONJA TË MËDHA) dhe fol
          menjëherë pas ose bashkë me zërin AI.
        </p>
      </div>

      {/* Filters & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {CEFR_FILTERS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setCefrFilter(lvl);
                const first =
                  lvl === "all"
                    ? clips[0]
                    : clips.find((c) => c.cefr === lvl);
                if (first) selectClip(first.id);
              }}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
                cefrFilter === lvl
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card border-border text-muted-foreground hover:bg-muted"
              )}
            >
              {lvl === "all" ? `Të gjitha (${clips.length})` : lvl}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
            {([0.8, 1] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setRate(spd)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-semibold transition-colors",
                  rate === spd
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {spd}x
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowStress((s) => !s)}
            className="text-xs h-8"
          >
            {showStress ? "Fshih theksin" : "Shfaq theksin"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowTranslations((s) => !s)}
            className="gap-1 text-xs h-8"
          >
            <Languages className="size-3.5" />
            {showTranslations ? "Fshih shqip" : "Shfaq shqip"}
          </Button>
        </div>
      </div>

      {/* Clip Selector */}
      <div className="flex flex-wrap gap-2">
        {filtered.map((clip) => (
          <button
            key={clip.id}
            type="button"
            onClick={() => selectClip(clip.id)}
            className={cn(
              "px-3 py-2 rounded-xl border text-left text-xs transition-colors",
              clip.id === current.id
                ? "border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/30 font-semibold"
                : "border-border bg-card hover:bg-muted/50"
            )}
          >
            <Badge variant="outline" className="text-[10px] mr-1.5">
              {clip.cefr}
            </Badge>
            {clip.titleSq}
          </button>
        ))}
      </div>

      {micError && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          {micError}
        </div>
      )}

      {/* Active Shadowing Clip */}
      <Card className="border-amber-500/30 bg-card/90">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{current.cefr}</Badge>
                <CardTitle className="text-lg">{current.titleSq}</CardTitle>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {current.situationSq}
              </p>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                Fokusi: {current.focusSq}
              </p>
            </div>
            <Badge variant="secondary">+{current.xp} XP</Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {current.lines.map((line, idx) => {
            const srsId = `sm-shd-${current.id}-${line.id}`;
            const saved = isPhraseSaved(srsId);
            const isRec = recordingLineId === line.id;
            const audioUrl = recordings[line.id];
            const done = Boolean(practicedMap[line.id]);

            return (
              <div
                key={line.id}
                className={cn(
                  "rounded-xl border p-3.5 space-y-2.5 transition-colors",
                  done
                    ? "border-emerald-500/40 bg-emerald-500/5"
                    : "border-border bg-background/60"
                )}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <span className="text-xs font-bold text-muted-foreground pt-0.5">
                        #{idx + 1}
                      </span>
                      <p className="font-semibold text-sm sm:text-base break-words">
                        {line.textEn}
                      </p>
                    </div>
                    {showStress && (
                      <p className="text-xs font-mono text-amber-700 dark:text-amber-300">
                        {line.stressGuideEn}
                      </p>
                    )}
                    {showTranslations && (
                      <p className="text-xs text-muted-foreground">
                        {line.translationSq}
                      </p>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant={saved ? "secondary" : "outline"}
                    size="sm"
                    disabled={saved || isSavingSrs}
                    onClick={() => handleSaveLine(srsId)}
                    className="gap-1 h-8 px-2.5 text-xs shrink-0 self-end sm:self-start"
                  >
                    {saved ? (
                      <>
                        <BookmarkCheck className="size-3.5 text-emerald-600" />
                        Në SRS
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="size-3.5" />+ Fjali në SRS
                      </>
                    )}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      speakEnglish(line.textEn, { accent, rate });
                      setPracticedMap((prev) => ({ ...prev, [line.id]: true }));
                    }}
                    className="gap-1.5 h-8 text-xs"
                  >
                    <Volume2 className="size-3.5" />
                    Dëgjo AI ({rate}x)
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant={isRec ? "destructive" : "secondary"}
                    onClick={() => toggleRecordLine(line.id)}
                    className="gap-1.5 h-8 text-xs"
                  >
                    {isRec ? (
                      <>
                        <Square className="size-3" />
                        Ndalo regjistrimin
                      </>
                    ) : (
                      <>
                        <Mic className="size-3.5" />
                        Regjistro veten
                      </>
                    )}
                  </Button>

                  {audioUrl && (
                    <audio
                      controls
                      src={audioUrl}
                      className="h-9 w-full sm:w-[240px] min-w-0"
                    />
                  )}
                </div>
              </div>
            );
          })}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">
              Rreshta të praktikuar: {practicedCount} / {current.lines.length}
            </span>

            {sessionResult ? (
              <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-1.5 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="size-4" />
                Seanca u ruajt! +{sessionResult.xpEarned} XP (
                {sessionResult.scorePercent}%)
              </div>
            ) : (
              <Button
                type="button"
                disabled={practicedCount === 0 || isSubmitting}
                onClick={handleFinishSession}
                className="gap-1.5"
              >
                <CheckCircle2 className="size-4" />
                {isSubmitting
                  ? "Duke ruajtur..."
                  : `Përfundo seancën Shadowing (+${current.xp} XP)`}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
