"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  MessageCircle,
  Sparkles,
  Table2,
  Turtle,
  Volume2,
  XCircle,
} from "lucide-react";
import type { LearnBlock, LessonData } from "@aleng/content";
import type { AccentPref } from "@/lib/progress/guest-store";
import { speakEnglish } from "@/lib/speech/tts";
import { getErrorTagLabel } from "./error-tag-labels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface IntroDeckProps {
  lesson: LessonData;
  accent: AccentPref;
  onStartExercises: () => void;
}

const registerLabels: Record<string, { label: string; color: string }> = {
  formal: {
    label: "Formale",
    color: "bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300",
  },
  neutral: {
    label: "Neutrale",
    color:
      "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
  },
  informal: {
    label: "E përditshme",
    color:
      "bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300",
  },
  slang: {
    label: "Slang / Mes miqsh",
    color:
      "bg-purple-500/15 text-purple-700 border-purple-500/30 dark:text-purple-300",
  },
};

function LearnCheckCard({
  block,
}: {
  block: Extract<LearnBlock, { kind: "check" }>;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const answered = selected !== null;
  const isCorrect = selected === block.correctIndex;

  return (
    <Card className="border-sky-500/35 bg-sky-50/40 dark:bg-sky-950/20">
      <CardContent className="p-4 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
          <HelpCircle className="h-3.5 w-3.5" />
          {block.titleSq ?? "Kontroll i shpejtë"}
        </div>
        <p className="text-xs sm:text-sm font-semibold text-foreground leading-relaxed">
          {block.promptSq}
        </p>
        <div className="grid gap-1.5">
          {block.options.map((opt, oIdx) => {
            const picked = selected === oIdx;
            const rightOpt = oIdx === block.correctIndex;
            let cls =
              "border-border/80 bg-card text-foreground hover:border-sky-500/50";
            if (answered) {
              if (rightOpt) {
                cls =
                  "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold";
              } else if (picked) {
                cls =
                  "border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-300";
              } else {
                cls = "border-border/50 bg-card/50 text-muted-foreground";
              }
            }
            return (
              <button
                key={oIdx}
                type="button"
                onClick={() => setSelected(oIdx)}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs sm:text-sm transition-colors ${cls}`}
              >
                <span>{opt}</span>
                {answered && rightOpt && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
                {answered && picked && !rightOpt && (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                )}
              </button>
            );
          })}
        </div>
        {answered && (
          <p
            className={`text-xs leading-relaxed rounded-lg px-2.5 py-2 ${
              isCorrect
                ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                : "bg-amber-500/10 text-amber-900 dark:text-amber-200"
            }`}
          >
            {block.explanationSq}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function LearnBlocksView({
  blocks,
  accent,
}: {
  blocks: LearnBlock[];
  accent: AccentPref;
}) {
  return (
    <div className="space-y-3">
      {blocks.map((block, idx) => {
        if (block.kind === "formula") {
          return (
            <Card
              key={idx}
              className="border-emerald-500/35 bg-emerald-50/40 dark:bg-emerald-950/20"
            >
              <CardContent className="p-4 space-y-1.5">
                {block.titleSq && (
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    {block.titleSq}
                  </p>
                )}
                <p className="font-mono text-sm sm:text-base font-extrabold text-foreground">
                  {block.en}
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {block.noteSq}
                </p>
              </CardContent>
            </Card>
          );
        }

        if (block.kind === "table") {
          return (
            <Card key={idx} className="border-border/80 bg-card/90 overflow-hidden">
              <CardContent className="p-0">
                {block.titleSq && (
                  <div className="flex items-center gap-1.5 px-4 pt-3 pb-2 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    <Table2 className="h-3.5 w-3.5" />
                    {block.titleSq}
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-y border-border/70 bg-muted/50">
                      <tr>
                        {block.headers.map((header, hIdx) => (
                          <th
                            key={hIdx}
                            className="px-3.5 py-2 font-bold text-foreground"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {block.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-muted/30">
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className="px-3.5 py-2 font-medium text-foreground/90"
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          );
        }

        if (block.kind === "examples") {
          return (
            <Card key={idx} className="border-border/80 bg-card/90">
              <CardContent className="p-4 space-y-2.5">
                {block.titleSq && (
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {block.titleSq}
                  </p>
                )}
                {block.items.map((ex, itemIdx) => (
                  <div
                    key={itemIdx}
                    className="rounded-xl border border-border/70 bg-background/60 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-foreground">
                        {ex.en}
                      </p>
                      <button
                        type="button"
                        onClick={() => speakEnglish(ex.en, { accent, rate: 0.95 })}
                        className="shrink-0 rounded-lg p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-muted"
                        aria-label="Dëgjo shembullin"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground">{ex.sq}</p>
                    {ex.tokens && ex.tokens.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {ex.tokens.map((tok, tIdx) => (
                          <button
                            key={tIdx}
                            type="button"
                            onClick={() => speakEnglish(tok, { accent, rate: 0.85 })}
                            className="rounded-lg border border-border/80 bg-card px-2 py-0.5 text-xs font-semibold hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300"
                            title="Kliko për të dëgjuar fjalën"
                          >
                            {tok}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        }

        if (block.kind === "check") {
          return <LearnCheckCard key={idx} block={block} />;
        }

        return (
          <Card
            key={idx}
            className="border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/20"
          >
            <CardContent className="p-4 space-y-1.5">
              {block.titleSq && (
                <p className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  {block.titleSq}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                <span className="text-rose-600 dark:text-rose-400 line-through font-medium">
                  {block.wrong}
                </span>
                <span className="text-muted-foreground">→</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {block.right}
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {block.whySq}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export function IntroDeck({
  lesson,
  accent,
  onStartExercises,
}: IntroDeckProps) {
  const [cardIndex, setCardIndex] = useState(0);
  const [showLearnOverview, setShowLearnOverview] = useState(
    Boolean(
      lesson.learn?.length &&
        ((lesson.vocabItems?.length ?? 0) > 0 ||
          (lesson.phrases?.length ?? 0) > 0)
    )
  );

  if (showLearnOverview && lesson.learn && lesson.learn.length > 0) {
    const hasVocab = (lesson.vocabItems?.length ?? 0) > 0;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <BookOpen className="h-4 w-4" />
          Mëso strukturën (para fjalëve)
        </div>

        <LearnBlocksView blocks={lesson.learn} accent={accent} />

        <Button
          type="button"
          onClick={() => setShowLearnOverview(false)}
          className="w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold text-base"
        >
          {hasVocab ? "Vazhdo te fjalët" : "Vazhdo te frazat"}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>

        <button
          type="button"
          onClick={onStartExercises}
          className="w-full text-center text-xs font-medium text-muted-foreground hover:text-foreground py-1"
        >
          Kalo direkt te ushtrimet →
        </button>
      </div>
    );
  }

  if (lesson.vocabItems && lesson.vocabItems.length > 0) {
    const items = lesson.vocabItems;
    const item = items[cardIndex]!;
    const sense = item.senses[0]!;
    const ipa = accent === "UK" ? item.ipaUk : item.ipaUs;
    const isLast = cardIndex === items.length - 1;

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
            <Sparkles className="h-4 w-4" />
            Fjalët e reja
          </span>
          <span>
            {cardIndex + 1} / {items.length}
          </span>
        </div>

        <Card className="border-emerald-500/30 bg-card/90 shadow-lg">
          <CardHeader className="space-y-3 pb-3">
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="text-[11px] uppercase">
                {item.pos}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">
                {accent} {ipa}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-3xl font-extrabold tracking-tight">
                {item.lemma}
              </CardTitle>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  onClick={() => speakEnglish(item.lemma, { accent, rate: 1 })}
                  aria-label="Dëgjo shqiptimin"
                  title="Dëgjo"
                >
                  <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() =>
                    speakEnglish(item.lemma, { accent, rate: 0.7 })
                  }
                  aria-label="Dëgjo ngadalë"
                  title="Ngadalë"
                >
                  <Turtle className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                </Button>
              </div>
            </div>

            <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-400">
              {sense.meaningSq}
            </p>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-xl border border-border/70 bg-background/50 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-foreground">
                  &ldquo;{sense.exampleEn}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglish(sense.exampleEn, { accent, rate: 1 })
                  }
                  className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-emerald-400"
                  aria-label="Dëgjo fjalinë"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs text-muted-foreground">{sense.exampleSq}</p>
            </div>

            {sense.collocations.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {sense.collocations.map((col) => (
                  <Badge key={col} variant="secondary" className="text-[11px]">
                    {col}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => setCardIndex((i) => Math.max(0, i - 1))}
            disabled={cardIndex === 0}
            className="h-11 px-4"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          {!isLast ? (
            <Button
              type="button"
              onClick={() => setCardIndex((i) => i + 1)}
              className="flex-1 h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
            >
              Fjala tjetër
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={onStartExercises}
              className="flex-1 h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
            >
              Fillo ushtrimet
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>

        {!isLast && (
          <button
            type="button"
            onClick={onStartExercises}
            className="w-full text-center text-xs font-medium text-muted-foreground hover:text-foreground py-1"
          >
            Kalo direkt te ushtrimet →
          </button>
        )}
      </div>
    );
  }

  if (lesson.grammarTopic) {
    const topic = lesson.grammarTopic;

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <BookOpen className="h-4 w-4" />
          Gramatika për shqipfolës
        </div>

        <Card className="border-border/70 bg-card/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-xl font-bold">{topic.titleSq}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed">
            <p className="text-foreground/90">{topic.explanationSq}</p>

            <div className="rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                Kontrasti me shqipen
              </div>
              <p className="text-xs sm:text-sm text-amber-950 dark:text-amber-100/90 leading-relaxed">
                {topic.albanianContrastSq}
              </p>
            </div>

            {topic.commonErrors.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Gabimet tipike që duhen shmangur
                </p>
                {topic.commonErrors.map((err, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border/70 bg-background/50 p-3 space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                      <span className="text-rose-600 dark:text-rose-400 line-through">
                        {err.wrong}
                      </span>
                      <span className="text-muted-foreground">→</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {err.right}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{err.noteSq}</p>
                    <Badge variant="outline" className="text-[10px]">
                      {getErrorTagLabel(err.errorTag)}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {lesson.learn && lesson.learn.length > 0 && (
          <LearnBlocksView blocks={lesson.learn} accent={accent} />
        )}

        <Button
          type="button"
          onClick={onStartExercises}
          className="w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold text-base"
        >
          Fillo ushtrimet
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    );
  }

  if (lesson.phrases && lesson.phrases.length > 0) {
    const phrases = lesson.phrases;
    const phrase = phrases[cardIndex]!;
    const reg = registerLabels[phrase.register] ?? registerLabels.neutral!;
    const isLast = cardIndex === phrases.length - 1;

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
            <MessageCircle className="h-4 w-4" />
            Fraza reale
          </span>
          <span>
            {cardIndex + 1} / {phrases.length}
          </span>
        </div>

        <Card className="border-emerald-500/30 bg-card/90 shadow-lg">
          <CardHeader className="space-y-3 pb-3">
            <span
              className={`inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${reg.color}`}
            >
              {reg.label}
            </span>

            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-2xl sm:text-3xl font-extrabold">
                {phrase.textEn}
              </CardTitle>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  onClick={() =>
                    speakEnglish(phrase.textEn, { accent, rate: 1 })
                  }
                  aria-label="Dëgjo frazën"
                >
                  <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() =>
                    speakEnglish(phrase.textEn, { accent, rate: 0.7 })
                  }
                  aria-label="Dëgjo ngadalë"
                >
                  <Turtle className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                </Button>
              </div>
            </div>

            <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-400">
              {phrase.meaningSq}
            </p>
          </CardHeader>

          <CardContent className="space-y-3">
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {phrase.contextSq}
            </p>
            <div className="rounded-xl border border-border/70 bg-background/50 p-3.5 space-y-1">
              <p className="text-sm font-medium">&ldquo;{phrase.exampleEn}&rdquo;</p>
              <p className="text-xs text-muted-foreground">{phrase.exampleSq}</p>
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => setCardIndex((i) => Math.max(0, i - 1))}
            disabled={cardIndex === 0}
            className="h-11 px-4"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          {!isLast ? (
            <Button
              type="button"
              onClick={() => setCardIndex((i) => i + 1)}
              className="flex-1 h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
            >
              Fraza tjetër
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={onStartExercises}
              className="flex-1 h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
            >
              Fillo ushtrimet
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (lesson.learn && lesson.learn.length > 0) {
    return (
      <div className="space-y-4">
        <LearnBlocksView blocks={lesson.learn} accent={accent} />
        <Button
          type="button"
          onClick={onStartExercises}
          className="w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
        >
          Fillo ushtrimet
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Button
        type="button"
        onClick={onStartExercises}
        className="w-full h-12 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
      >
        Fillo ushtrimet
      </Button>
    </div>
  );
}
