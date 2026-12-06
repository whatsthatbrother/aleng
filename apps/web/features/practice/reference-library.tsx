"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkCheck,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Search,
  Volume2,
} from "lucide-react";
import type {
  FalseFriendData,
  GrammarTopicEntry,
  PhraseItem,
  VocabItem,
} from "@aleng/content";
import {
  addGuestSrsVocabItem,
  makeSrsCardKey,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { speakEnglish } from "@/lib/speech/tts";
import { saveGlossaryWordToSrsAction } from "@/features/practice/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type LibraryTab = "vocab" | "phrases" | "grammar" | "false_friends";
type RegisterFilter = "all" | "informal" | "neutral" | "slang" | "formal";
type CefrFilter = "all" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

interface ReferenceLibraryProps {
  vocabItems: VocabItem[];
  phrases: PhraseItem[];
  grammarTopics: GrammarTopicEntry[];
  falseFriends: FalseFriendData[];
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
  serverSavedSrsIds: string[];
}

export function ReferenceLibrary({
  vocabItems,
  phrases,
  grammarTopics,
  falseFriends,
  isAuthenticated,
  initialAccent,
  serverSavedSrsIds,
}: ReferenceLibraryProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [tab, setTab] = useState<LibraryTab>("vocab");
  const [cefrFilter, setCefrFilter] = useState<CefrFilter>("all");
  const [query, setQuery] = useState("");
  const [registerFilter, setRegisterFilter] = useState<RegisterFilter>("all");
  const [expandedGrammar, setExpandedGrammar] = useState<
    Record<string, boolean>
  >({});
  const [savedIds, setSavedIds] = useState<string[]>(serverSavedSrsIds);
  const [isSavingSrs, startSrsTransition] = useTransition();

  const q = query.trim().toLowerCase();

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const isVocabSaved = (id: string) =>
    isAuthenticated
      ? savedIds.includes(id)
      : Boolean(guest.srsCards[makeSrsCardKey("vocab", id)]);

  const handleAddSrs = (id: string) => {
    if (!isAuthenticated) {
      addGuestSrsVocabItem(id);
      return;
    }
    startSrsTransition(async () => {
      const res = await saveGlossaryWordToSrsAction({ itemId: id });
      if (res.saved) {
        setSavedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      }
    });
  };

  const filteredVocab = vocabItems.filter((v) => {
    if (cefrFilter !== "all" && v.cefr !== cefrFilter) return false;
    if (!q) return true;
    return (
      v.lemma.toLowerCase().includes(q) ||
      v.senses.some((s) => s.meaningSq.toLowerCase().includes(q))
    );
  });

  const filteredPhrases = phrases.filter((p) => {
    if (cefrFilter !== "all" && p.cefr !== cefrFilter) return false;
    if (registerFilter !== "all" && p.register !== registerFilter) return false;
    if (!q) return true;
    return (
      p.textEn.toLowerCase().includes(q) ||
      p.meaningSq.toLowerCase().includes(q)
    );
  });

  const filteredGrammar = grammarTopics.filter((g) => {
    if (cefrFilter !== "all" && g.topic.cefr !== cefrFilter) return false;
    if (!q) return true;
    return (
      g.topic.titleSq.toLowerCase().includes(q) ||
      g.unitTitleSq.toLowerCase().includes(q) ||
      g.topic.explanationSq.toLowerCase().includes(q)
    );
  });

  const filteredFalseFriends = falseFriends.filter(
    (ff) =>
      !q ||
      ff.en.toLowerCase().includes(q) ||
      ff.sqLooksLike.toLowerCase().includes(q) ||
      ff.realMeaningSq.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/practice"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Praktika
        </Link>

        <button
          type="button"
          onClick={toggleAccent}
          className="rounded-lg border border-border/80 bg-card px-2.5 py-1 text-xs font-bold hover:border-emerald-500/50"
        >
          {accent === "US" ? "EN · US" : "EN · UK"}
        </button>
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Biblioteka &amp; Fjalori
        </h1>
        <p className="text-sm text-muted-foreground">
          Kërko fjalë, fraza të përditshme, rregulla gramatike dhe miqtë e rremë
          shqip–anglisht (A1–C2).
        </p>
      </div>

      {/* Search + CEFR Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kërko në anglisht ose shqip..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", "Të gjitha"],
              ["A1", "A1"],
              ["A2", "A2"],
              ["B1", "B1"],
              ["B2", "B2"],
              ["C1", "C1"],
              ["C2", "C2"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setCefrFilter(val)}
              className={cn(
                "rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors",
                cefrFilter === val
                  ? val === "C2"
                    ? "border-indigo-500 bg-indigo-500/15 text-indigo-800 dark:text-indigo-300"
                    : val === "C1"
                      ? "border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-300"
                      : val === "B2"
                        ? "border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        : val === "B1"
                          ? "border-violet-500 bg-violet-500/15 text-violet-800 dark:text-violet-300"
                          : val === "A2"
                            ? "border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-300"
                            : "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                  : "border-border text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Tabs */}
      <div
        role="tablist"
        aria-label="Kategoritë e bibliotekës"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl border border-border/70 bg-muted/40 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "vocab"}
          onClick={() => setTab("vocab")}
          className={cn(
            "rounded-lg px-2 py-2 text-xs font-bold transition-colors",
            tab === "vocab"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Fjalori ({filteredVocab.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "phrases"}
          onClick={() => setTab("phrases")}
          className={cn(
            "rounded-lg px-2 py-2 text-xs font-bold transition-colors",
            tab === "phrases"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Fraza reale ({filteredPhrases.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "grammar"}
          onClick={() => setTab("grammar")}
          className={cn(
            "rounded-lg px-2 py-2 text-xs font-bold transition-colors",
            tab === "grammar"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Gramatika ({filteredGrammar.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "false_friends"}
          onClick={() => setTab("false_friends")}
          className={cn(
            "rounded-lg px-2 py-2 text-xs font-bold transition-colors",
            tab === "false_friends"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Miqtë e rremë ({filteredFalseFriends.length})
        </button>
      </div>

      {/* Tab 1: Vocab */}
      {tab === "vocab" && (
        <div className="space-y-2.5">
          {filteredVocab.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              Nuk u gjet asnjë fjalë për &quot;{query}&quot;.
            </p>
          ) : (
            filteredVocab.map((v) => {
              const sense = v.senses[0];
              const saved = isVocabSaved(v.id);
              return (
                <Card key={v.id} className="border-border/70">
                  <CardContent className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            variant="outline"
                            className="text-[10px] font-bold"
                          >
                            {v.cefr}
                          </Badge>
                          <span className="font-bold text-base">{v.lemma}</span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {accent === "US" ? v.ipaUs : v.ipaUk}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              speakEnglish(v.lemma, { accent, rate: 0.9 })
                            }
                            className="rounded-lg border border-border/70 p-1 text-emerald-700 dark:text-emerald-400"
                            aria-label={`Dëgjo ${v.lemma}`}
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                          {sense?.meaningSq}
                        </p>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant={saved ? "secondary" : "outline"}
                        disabled={saved || isSavingSrs}
                        onClick={() => handleAddSrs(v.id)}
                        className="text-xs shrink-0"
                      >
                        {saved ? (
                          <>
                            <BookmarkCheck className="mr-1 h-3.5 w-3.5" />
                            SRS ✓
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="mr-1 h-3.5 w-3.5" />+ SRS
                          </>
                        )}
                      </Button>
                    </div>
                    {sense && (
                      <p className="text-xs text-muted-foreground">
                        {sense.exampleEn} — <em>{sense.exampleSq}</em>
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Phrases */}
      {tab === "phrases" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "Të gjitha"],
                ["neutral", "Neutrale"],
                ["informal", "Joformale"],
                ["slang", "Slang"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRegisterFilter(val)}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-xs font-semibold",
                  registerFilter === val
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                    : "border-border text-muted-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredPhrases.map((p) => (
              <Card key={p.id} className="border-border/70">
                <CardContent className="p-3.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-base">{p.textEn}</p>
                      <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                        {p.meaningSq}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="text-[10px] font-bold">
                        {p.cefr}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px]">
                        {p.register}
                      </Badge>
                      <button
                        type="button"
                        onClick={() =>
                          speakEnglish(p.textEn, { accent, rate: 0.95 })
                        }
                        className="rounded-lg border border-border/70 p-1 text-emerald-700 dark:text-emerald-400"
                        aria-label={`Dëgjo ${p.textEn}`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{p.contextSq}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Grammar */}
      {tab === "grammar" && (
        <div className="space-y-2.5">
          {filteredGrammar.map(({ unitOrder, unitTitleSq, topic }) => {
            const isOpen = expandedGrammar[topic.id] ?? false;
            return (
              <Card key={topic.id} className="border-border/70">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="text-[10px] font-bold">
                          {topic.cefr}
                        </Badge>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Njësia {unitOrder} • {unitTitleSq}
                        </span>
                      </div>
                      <CardTitle className="text-base mt-0.5">
                        {topic.titleSq}
                      </CardTitle>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGrammar((prev) => ({
                          ...prev,
                          [topic.id]: !isOpen,
                        }))
                      }
                      className="rounded-lg border border-border/80 px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                    >
                      {isOpen ? (
                        <>
                          Mbyll <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          Hap <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </CardHeader>

                {isOpen && (
                  <CardContent className="space-y-3 pt-1 text-xs sm:text-sm">
                    <div className="space-y-1">
                      <p className="font-bold text-foreground">Shpjegimi:</p>
                      <p className="text-muted-foreground leading-relaxed">
                        {topic.explanationSq}
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/25 p-3 space-y-1">
                      <p className="font-bold text-amber-800 dark:text-amber-300">
                        Kujdes për shqipfolësit:
                      </p>
                      <p className="leading-relaxed">
                        {topic.albanianContrastSq}
                      </p>
                    </div>

                    {topic.commonErrors.length > 0 && (
                      <div className="space-y-2">
                        <p className="font-bold">Gabime tipike:</p>
                        {topic.commonErrors.map((err, i) => (
                          <div
                            key={i}
                            className="rounded-lg border border-border/60 bg-background/60 p-2.5 space-y-1 text-xs"
                          >
                            <p className="text-rose-700 dark:text-rose-400 line-through">
                              {err.wrong}
                            </p>
                            <p className="font-bold text-emerald-700 dark:text-emerald-400">
                              ✓ {err.right}
                            </p>
                            <p className="text-muted-foreground">
                              {err.noteSq}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Tab 4: False Friends */}
      {tab === "false_friends" && (
        <div className="space-y-2.5">
          {filteredFalseFriends.map((ff) => (
            <Card key={ff.id} className="border-amber-500/30">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-extrabold">{ff.en}</span>
                  <button
                    type="button"
                    onClick={() => speakEnglish(ff.en, { accent, rate: 0.9 })}
                    className="rounded-lg border border-border/70 p-1 text-amber-700 dark:text-amber-400"
                    aria-label={`Dëgjo ${ff.en}`}
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-1.5 text-xs">
                  <p className="rounded-lg bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 text-rose-800 dark:text-rose-300 font-medium">
                    ✗ Duket si: {ff.sqLooksLike}
                  </p>
                  <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1.5 text-emerald-800 dark:text-emerald-300 font-bold">
                    ✓ Kuptimi i vërtetë: {ff.realMeaningSq}
                  </p>
                </div>

                <p className="text-xs text-muted-foreground">
                  {ff.exampleEn} — <em>{ff.exampleSq}</em>
                </p>
                <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                  Shënim: {ff.noteSq}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
