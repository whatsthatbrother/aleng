"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookMarked,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  Lightbulb,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Volume2,
  XCircle,
} from "lucide-react";
import type {
  CuratedResource,
  GrammarTopicEntry,
  IdiomEntry,
  IrregularVerbEntry,
  LibraryVocabEntry,
  PhrasalVerbEntry,
  StudyGuideEntry,
  TechJargonEntry,
} from "@aleng/content";
import { saveGlossaryWordToSrsAction } from "@/features/practice/actions";
import {
  addGuestSrsItem,
  makeSrsCardKey,
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { speakEnglish } from "@/lib/speech/tts";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type MainTab =
  | "vocab"
  | "verbs"
  | "phrasal"
  | "idioms"
  | "grammar"
  | "tech"
  | "resources";
type CefrFilter = "all" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
type VerbGroupFilter = "all" | "A-A-A" | "A-B-B" | "A-B-C" | "A-B-A" | "i-a-u";
type TechCategoryFilter = "all" | "Tech & IT" | "Biznes & Zyrë" | "Akademike";
type ResourceView = "catalog" | "guides";

interface EnglishLibraryProps {
  vocab: LibraryVocabEntry[];
  irregularVerbs: IrregularVerbEntry[];
  phrasalVerbs: PhrasalVerbEntry[];
  idioms: IdiomEntry[];
  grammarTopics: GrammarTopicEntry[];
  techJargon: TechJargonEntry[];
  resources: CuratedResource[];
  studyGuides: StudyGuideEntry[];
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
  serverSavedItems: Array<{ itemType: "vocab" | "phrase"; itemId: string }>;
}

const VERB_GROUPS: VerbGroupFilter[] = [
  "all",
  "A-A-A",
  "A-B-B",
  "A-B-C",
  "A-B-A",
  "i-a-u",
];

const CEFR_FILTERS: CefrFilter[] = ["all", "A1", "A2", "B1", "B2", "C1", "C2"];
const CEFR_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
const TECH_CATEGORIES: TechCategoryFilter[] = [
  "all",
  "Tech & IT",
  "Biznes & Zyrë",
  "Akademike",
];

const RESOURCE_CATEGORIES: Array<{
  id: string;
  label: string;
}> = [
  { id: "all", label: "Të gjitha" },
  { id: "podcasts", label: "Podkaste" },
  { id: "radio", label: "Radio Live" },
  { id: "listening", label: "Dëgjim" },
  { id: "speaking", label: "Të folur" },
  { id: "watching", label: "Video & TV" },
  { id: "reading", label: "Lexim & Libra" },
  { id: "writing", label: "Shkrim" },
  { id: "ai", label: "AI" },
  { id: "grammar", label: "Gramatikë" },
  { id: "vocabulary", label: "Fjalor & Kartat" },
  { id: "tools", label: "Mjete" },
  { id: "tests", label: "Ushtrime & Teste" },
  { id: "classes", label: "Klasa Online" },
  { id: "methods", label: "Metoda" },
  { id: "faq", label: "FAQ" },
];

function getYouGlishUrl(term: string, accent: AccentPref): string {
  const clean = term.trim().split("—")[0]?.trim() ?? term.trim();
  const variant = accent === "UK" ? "uk" : "us";
  return `https://youglish.com/pronounce/${encodeURIComponent(clean)}/${variant}`;
}

function getCambridgeUrl(term: string): string {
  const clean = term.trim().toLowerCase();
  return `https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(clean)}`;
}

function resourceMatchesCefr(
  resource: CuratedResource,
  filter: CefrFilter
): boolean {
  if (filter === "all") return true;
  const targetIdx = CEFR_ORDER.indexOf(filter);
  const minIdx = CEFR_ORDER.indexOf(resource.cefrMin);
  const maxIdx = CEFR_ORDER.indexOf(resource.cefrMax);
  return targetIdx >= minIdx && targetIdx <= maxIdx;
}

function normalizeVerbAnswer(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function matchesVerbForm(userInput: string, expected: string): boolean {
  const cleanUser = normalizeVerbAnswer(userInput);
  if (!cleanUser) return false;
  const variants = expected
    .split("/")
    .map((part) => normalizeVerbAnswer(part));
  return variants.includes(cleanUser);
}

export function EnglishLibrary({
  vocab,
  irregularVerbs,
  phrasalVerbs,
  idioms,
  grammarTopics,
  techJargon,
  resources,
  studyGuides,
  isAuthenticated,
  initialAccent,
  serverSavedItems,
}: EnglishLibraryProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const [tab, setTab] = useState<MainTab>("vocab");
  const [cefrFilter, setCefrFilter] = useState<CefrFilter>("all");
  const [topicFilter, setTopicFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<VerbGroupFilter>("all");
  const [techCategoryFilter, setTechCategoryFilter] =
    useState<TechCategoryFilter>("all");
  const [resourceView, setResourceView] = useState<ResourceView>("catalog");
  const [resourceCategoryFilter, setResourceCategoryFilter] =
    useState<string>("all");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [vocabLimit, setVocabLimit] = useState(60);
  const [query, setQuery] = useState("");
  const [expandedGrammar, setExpandedGrammar] = useState<
    Record<string, boolean>
  >({});

  const [savedKeys, setSavedKeys] = useState<string[]>(() =>
    serverSavedItems.map((x) => makeSrsCardKey(x.itemType, x.itemId))
  );
  const [isSavingSrs, startSrsTransition] = useTransition();

  // Interactive 10-verb drill state
  const [drillVerbs, setDrillVerbs] = useState<IrregularVerbEntry[] | null>(
    null
  );
  const [drillIdx, setDrillIdx] = useState(0);
  const [pastInput, setPastInput] = useState("");
  const [participleInput, setParticipleInput] = useState("");
  const [drillChecked, setDrillChecked] = useState<{
    pastOk: boolean;
    participleOk: boolean;
  } | null>(null);
  const [drillScore, setDrillScore] = useState(0);
  const [drillDone, setDrillDone] = useState(false);

  const q = query.trim().toLowerCase();

  const topics = useMemo(
    () => Array.from(new Set(vocab.map((v) => v.topic))),
    [vocab]
  );

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) {
      saveGuestPrefs({ accentPref: next });
    }
  };

  const isSaved = (itemType: "vocab" | "phrase", itemId: string) => {
    const key = makeSrsCardKey(itemType, itemId);
    return isAuthenticated
      ? savedKeys.includes(key)
      : Boolean(guest.srsCards[key]);
  };

  const handleAddSrs = (itemType: "vocab" | "phrase", itemId: string) => {
    const key = makeSrsCardKey(itemType, itemId);
    if (!isAuthenticated) {
      addGuestSrsItem(itemType, itemId);
      return;
    }
    startSrsTransition(async () => {
      const res = await saveGlossaryWordToSrsAction({ itemId, itemType });
      if (res.saved) {
        setSavedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
      }
    });
  };

  const filteredVocab = useMemo(
    () =>
      vocab.filter((v) => {
        if (cefrFilter !== "all" && v.cefr !== cefrFilter) return false;
        if (topicFilter !== "all" && v.topic !== topicFilter) return false;
        if (!q) return true;
        return (
          v.lemma.toLowerCase().includes(q) ||
          v.meaningSq.toLowerCase().includes(q) ||
          v.topic.toLowerCase().includes(q) ||
          v.exampleEn.toLowerCase().includes(q)
        );
      }),
    [vocab, cefrFilter, topicFilter, q]
  );

  const filteredVerbs = useMemo(
    () =>
      irregularVerbs.filter((v) => {
        if (cefrFilter !== "all" && v.cefr !== cefrFilter) return false;
        if (groupFilter !== "all" && v.group !== groupFilter) return false;
        if (!q) return true;
        return (
          v.base.toLowerCase().includes(q) ||
          v.past.toLowerCase().includes(q) ||
          v.participle.toLowerCase().includes(q) ||
          v.meaningSq.toLowerCase().includes(q)
        );
      }),
    [irregularVerbs, cefrFilter, groupFilter, q]
  );

  const filteredPhrasals = useMemo(
    () =>
      phrasalVerbs.filter((pv) => {
        if (cefrFilter !== "all" && pv.cefr !== cefrFilter) return false;
        if (!q) return true;
        return (
          pv.textEn.toLowerCase().includes(q) ||
          pv.verb.toLowerCase().includes(q) ||
          pv.meaningSq.toLowerCase().includes(q) ||
          pv.exampleEn.toLowerCase().includes(q)
        );
      }),
    [phrasalVerbs, cefrFilter, q]
  );

  const filteredIdioms = useMemo(
    () =>
      idioms.filter((id) => {
        if (cefrFilter !== "all" && id.cefr !== cefrFilter) return false;
        if (!q) return true;
        return (
          id.textEn.toLowerCase().includes(q) ||
          id.meaningSq.toLowerCase().includes(q) ||
          (id.albanianEquivalentSq?.toLowerCase().includes(q) ?? false)
        );
      }),
    [idioms, cefrFilter, q]
  );

  const filteredGrammar = useMemo(
    () =>
      grammarTopics.filter((g) => {
        if (cefrFilter !== "all" && g.topic.cefr !== cefrFilter) return false;
        if (!q) return true;
        return (
          g.topic.titleSq.toLowerCase().includes(q) ||
          g.unitTitleSq.toLowerCase().includes(q) ||
          g.topic.explanationSq.toLowerCase().includes(q)
        );
      }),
    [grammarTopics, cefrFilter, q]
  );

  const filteredTechJargon = useMemo(
    () =>
      techJargon.filter((item) => {
        if (cefrFilter !== "all" && item.cefr !== cefrFilter) return false;
        if (
          techCategoryFilter !== "all" &&
          item.category !== techCategoryFilter
        )
          return false;
        if (!q) return true;
        return (
          item.term.toLowerCase().includes(q) ||
          item.meaningSq.toLowerCase().includes(q) ||
          item.commonMistakeSq.toLowerCase().includes(q) ||
          item.exampleEn.toLowerCase().includes(q)
        );
      }),
    [techJargon, cefrFilter, techCategoryFilter, q]
  );

  const filteredResources = useMemo(
    () =>
      resources.filter((res) => {
        if (featuredOnly && !res.featured) return false;
        if (
          resourceCategoryFilter !== "all" &&
          res.category !== resourceCategoryFilter
        )
          return false;
        if (!resourceMatchesCefr(res, cefrFilter)) return false;
        if (!q) return true;
        return (
          res.title.toLowerCase().includes(q) ||
          res.descriptionSq.toLowerCase().includes(q) ||
          res.subCategorySq.toLowerCase().includes(q) ||
          res.howToUseSq.toLowerCase().includes(q)
        );
      }),
    [resources, featuredOnly, resourceCategoryFilter, cefrFilter, q]
  );

  const filteredGuides = useMemo(
    () =>
      studyGuides.filter((g) => {
        if (!q) return true;
        return (
          g.titleSq.toLowerCase().includes(q) ||
          g.summarySq.toLowerCase().includes(q) ||
          g.stepsSq.some((s) => s.toLowerCase().includes(q))
        );
      }),
    [studyGuides, q]
  );

  const startVerbDrill = () => {
    const pool = filteredVerbs.length >= 10 ? filteredVerbs : irregularVerbs;
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 10);
    setDrillVerbs(shuffled);
    setDrillIdx(0);
    setPastInput("");
    setParticipleInput("");
    setDrillChecked(null);
    setDrillScore(0);
    setDrillDone(false);
  };

  const checkVerbDrill = () => {
    if (!drillVerbs || drillChecked) return;
    const current = drillVerbs[drillIdx];
    if (!current) return;
    const pastOk = matchesVerbForm(pastInput, current.past);
    const participleOk = matchesVerbForm(participleInput, current.participle);
    setDrillChecked({ pastOk, participleOk });
    if (pastOk && participleOk) {
      setDrillScore((s) => s + 1);
    }
  };

  const nextVerbDrill = () => {
    if (!drillVerbs) return;
    if (drillIdx + 1 >= drillVerbs.length) {
      setDrillDone(true);
      return;
    }
    setDrillIdx((i) => i + 1);
    setPastInput("");
    setParticipleInput("");
    setDrillChecked(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full mb-2">
            <BookMarked className="size-3.5" />
            Biblioteka e Anglishtes
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            Referencë e plotë për A1–C2
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {vocab.length} fjalë bazë & tematike, {irregularVerbs.length} folje
            të parregullta, {phrasalVerbs.length} phrasal verbs, {idioms.length}{" "}
            idioma, {techJargon.length} terma tech & pune,{" "}
            {grammarTopics.length} tema gramatikore dhe {resources.length}{" "}
            burime të kuruara.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
          <Link
            href="/practice/library"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "gap-1"
            )}
          >
            Fjalori i kursit
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>

      {/* Main category tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "vocab", label: `Fjalori (${vocab.length})` },
            {
              id: "verbs",
              label: `Folje të Parregullta (${irregularVerbs.length})`,
            },
            { id: "phrasal", label: `Phrasal Verbs (${phrasalVerbs.length})` },
            { id: "idioms", label: `Idioma (${idioms.length})` },
            { id: "grammar", label: `Gramatika (${grammarTopics.length})` },
            {
              id: "tech",
              label: `Shqiptim Tech & Punë (${techJargon.length})`,
            },
            {
              id: "resources",
              label: `Burime & Media (${resources.length})`,
            },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-medium border transition-colors",
              tab === item.id
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                : "bg-card/60 border-border hover:bg-muted text-muted-foreground"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Search & CEFR Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVocabLimit(60);
            }}
            placeholder="Kërko anglisht ose shqip..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CEFR_FILTERS.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => {
                setCefrFilter(level);
                setVocabLimit(60);
              }}
              className={cn(
                "px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
                cefrFilter === level
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card border-border text-muted-foreground hover:bg-muted"
              )}
            >
              {level === "all" ? "Të gjitha" : level}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: VOCAB */}
      {tab === "vocab" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTopicFilter("all");
                setVocabLimit(60);
              }}
              className={cn(
                "px-2.5 py-1 rounded-full text-xs border transition-colors",
                topicFilter === "all"
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-medium"
                  : "bg-card border-border text-muted-foreground hover:bg-muted"
              )}
            >
              Të gjitha temat ({vocab.length})
            </button>
            {topics.map((topicName) => (
              <button
                key={topicName}
                type="button"
                onClick={() => {
                  setTopicFilter(topicName);
                  setVocabLimit(60);
                }}
                className={cn(
                  "px-2.5 py-1 rounded-full text-xs border transition-colors",
                  topicFilter === topicName
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-medium"
                    : "bg-card border-border text-muted-foreground hover:bg-muted"
                )}
              >
                {topicName}
              </button>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Duke shfaqur {Math.min(vocabLimit, filteredVocab.length)} nga{" "}
            {filteredVocab.length} fjalë (gjithsej {vocab.length})
          </p>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredVocab.slice(0, vocabLimit).map((v) => {
              const saved = isSaved("vocab", v.id);
              const ipa = accent === "UK" ? v.ipaUk : v.ipaUs;
              return (
                <Card key={v.id} className="bg-card/80">
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-base break-words">{v.lemma}</span>
                          <span className="text-xs font-mono text-muted-foreground">
                            {ipa}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {v.cefr}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {v.pos}
                          </Badge>
                        </div>
                        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                          {v.meaningSq}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Dëgjo ${v.lemma}`}
                          onClick={() =>
                            speakEnglish(v.lemma, { accent, rate: 0.95 })
                          }
                        >
                          <Volume2 className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant={saved ? "secondary" : "outline"}
                          size="sm"
                          disabled={saved || isSavingSrs}
                          onClick={() => handleAddSrs("vocab", v.id)}
                          className="gap-1 h-8 px-2.5 text-xs"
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

                    <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs space-y-0.5">
                      <p className="text-foreground">
                        &ldquo;{v.exampleEn}&rdquo;
                      </p>
                      <p className="text-muted-foreground">{v.exampleSq}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <a
                        href={getYouGlishUrl(v.lemma, accent)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:underline"
                      >
                        <Play className="size-3" />
                        YouGlish ({accent})
                      </a>
                      <span className="text-muted-foreground/40 text-xs">•</span>
                      <a
                        href={getCambridgeUrl(v.lemma)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline"
                      >
                        <ExternalLink className="size-3" />
                        Cambridge
                      </a>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {filteredVocab.length > vocabLimit && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setVocabLimit((prev) => prev + 60)}
              >
                Shfaq 60 fjalë të tjera ({filteredVocab.length - vocabLimit} të
                mbetura)
              </Button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: IRREGULAR VERBS + 10-VERB DRILL */}
      {tab === "verbs" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {VERB_GROUPS.map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setGroupFilter(grp)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs border transition-colors",
                    groupFilter === grp
                      ? "bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300 font-semibold"
                      : "bg-card border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  {grp === "all" ? "Të gjitha modelet" : `Modeli ${grp}`}
                </button>
              ))}
            </div>

            <Button
              type="button"
              onClick={startVerbDrill}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
              size="sm"
            >
              <Play className="size-3.5" />
              Praktiko 10 folje
            </Button>
          </div>

          {drillVerbs && (
            <Card className="border-emerald-500/40 bg-emerald-500/5">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="size-4 text-emerald-500" />
                  Ushtrimi i Foljeve të Parregullta
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">
                    {Math.min(drillIdx + 1, drillVerbs.length)} /{" "}
                    {drillVerbs.length}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDrillVerbs(null)}
                  >
                    Mbyll
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {drillDone ? (
                  <div className="space-y-3 py-2">
                    <p className="text-lg font-bold">
                      Rezultati: {drillScore} / {drillVerbs.length} saktë!
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {drillScore >= 8
                        ? "Shkëlqyeshëm! I zotëron shumë mirë këto forma."
                        : "Mirë! Përsërit edhe një raund ose shto foljet e vështira në SRS."}
                    </p>
                    <Button
                      type="button"
                      onClick={startVerbDrill}
                      size="sm"
                      className="gap-1.5"
                    >
                      <RotateCcw className="size-3.5" />
                      10 folje të reja
                    </Button>
                  </div>
                ) : (
                  (() => {
                    const current = drillVerbs[drillIdx];
                    if (!current) return null;
                    return (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xl font-bold">
                            {current.base}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            — {current.meaningSq}
                          </span>
                          <Badge variant="secondary" className="text-[10px]">
                            {current.group}
                          </Badge>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              speakEnglish(current.base, { accent, rate: 0.95 })
                            }
                          >
                            <Volume2 className="size-4" />
                          </Button>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-muted-foreground">
                              V2 (Past Simple)
                            </label>
                            <Input
                              value={pastInput}
                              disabled={Boolean(drillChecked)}
                              onChange={(e) => setPastInput(e.target.value)}
                              placeholder="p.sh. went"
                            />
                            {drillChecked && (
                              <p
                                className={cn(
                                  "text-xs flex items-center gap-1",
                                  drillChecked.pastOk
                                    ? "text-emerald-600"
                                    : "text-red-500"
                                )}
                              >
                                {drillChecked.pastOk ? (
                                  <CheckCircle2 className="size-3.5" />
                                ) : (
                                  <XCircle className="size-3.5" />
                                )}
                                Saktë: <strong>{current.past}</strong>
                              </p>
                            )}
                          </div>

                          <div className="space-y-1">
                            <label className="text-xs font-medium text-muted-foreground">
                              V3 (Past Participle)
                            </label>
                            <Input
                              value={participleInput}
                              disabled={Boolean(drillChecked)}
                              onChange={(e) =>
                                setParticipleInput(e.target.value)
                              }
                              placeholder="p.sh. gone"
                            />
                            {drillChecked && (
                              <p
                                className={cn(
                                  "text-xs flex items-center gap-1",
                                  drillChecked.participleOk
                                    ? "text-emerald-600"
                                    : "text-red-500"
                                )}
                              >
                                {drillChecked.participleOk ? (
                                  <CheckCircle2 className="size-3.5" />
                                ) : (
                                  <XCircle className="size-3.5" />
                                )}
                                Saktë: <strong>{current.participle}</strong>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {!drillChecked ? (
                            <Button
                              type="button"
                              size="sm"
                              onClick={checkVerbDrill}
                              disabled={
                                !pastInput.trim() || !participleInput.trim()
                              }
                            >
                              Kontrollo
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              onClick={nextVerbDrill}
                            >
                              {drillIdx + 1 >= drillVerbs.length
                                ? "Shiko rezultatin"
                                : "Folja tjetër"}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })()
                )}
              </CardContent>
            </Card>
          )}

          <p className="text-xs text-muted-foreground">
            Duke shfaqur {filteredVerbs.length} nga {irregularVerbs.length} folje
          </p>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredVerbs.map((v) => {
              const saved = isSaved("vocab", v.id);
              return (
                <Card key={v.id} className="bg-card/80">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
                          <span>{v.base}</span>
                          <span className="text-muted-foreground">→</span>
                          <span className="text-sky-600 dark:text-sky-300">
                            {v.past}
                          </span>
                          <span className="text-muted-foreground">→</span>
                          <span className="text-emerald-600 dark:text-emerald-300">
                            {v.participle}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                          {v.ipaBase} • {v.ipaPast} • {v.ipaParticiple}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-xs font-medium text-foreground">
                            {v.meaningSq}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {v.cefr}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {v.group}
                          </Badge>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Dëgjo ${v.base}`}
                          onClick={() =>
                            speakEnglish(
                              `${v.base}, ${v.past}, ${v.participle}`,
                              { accent, rate: 0.9 }
                            )
                          }
                        >
                          <Volume2 className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant={saved ? "secondary" : "outline"}
                          size="sm"
                          disabled={saved || isSavingSrs}
                          onClick={() => handleAddSrs("vocab", v.id)}
                          className="gap-1 h-8 px-2.5 text-xs"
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

                    <div className="rounded-lg bg-muted/50 px-3 py-1.5 text-xs">
                      <p>&ldquo;{v.exampleEn}&rdquo;</p>
                      <p className="text-muted-foreground">{v.exampleSq}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PHRASAL VERBS */}
      {tab === "phrasal" && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Duke shfaqur {filteredPhrasals.length} nga {phrasalVerbs.length}{" "}
            phrasal verbs
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {filteredPhrasals.map((pv) => {
              const saved = isSaved("phrase", pv.id);
              return (
                <Card key={pv.id} className="bg-card/80">
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-base">
                            {pv.textEn}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {pv.cefr}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {pv.separable ? "E ndashme" : "E pandashme"}
                          </Badge>
                        </div>
                        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                          {pv.meaningSq}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Dëgjo ${pv.textEn}`}
                          onClick={() =>
                            speakEnglish(pv.textEn, { accent, rate: 0.95 })
                          }
                        >
                          <Volume2 className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant={saved ? "secondary" : "outline"}
                          size="sm"
                          disabled={saved || isSavingSrs}
                          onClick={() => handleAddSrs("phrase", pv.id)}
                          className="gap-1 h-8 px-2.5 text-xs"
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

                    <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs space-y-0.5">
                      <p>&ldquo;{pv.exampleEn}&rdquo;</p>
                      <p className="text-muted-foreground">{pv.exampleSq}</p>
                    </div>
                    <div className="flex items-center gap-2 pt-0.5">
                      <a
                        href={getYouGlishUrl(pv.textEn, accent)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:underline"
                      >
                        <Play className="size-3" />
                        YouGlish ({accent})
                      </a>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: IDIOMS */}
      {tab === "idioms" && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Duke shfaqur {filteredIdioms.length} nga {idioms.length} idioma
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {filteredIdioms.map((item) => {
              const saved = isSaved("phrase", item.id);
              return (
                <Card key={item.id} className="bg-card/80">
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-base">
                            {item.textEn}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {item.cefr}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {item.register}
                          </Badge>
                        </div>
                        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                          {item.meaningSq}
                        </p>
                        {item.albanianEquivalentSq && (
                          <p className="text-xs text-muted-foreground">
                            Përafrim shqip: {item.albanianEquivalentSq}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Dëgjo ${item.textEn}`}
                          onClick={() =>
                            speakEnglish(item.textEn, { accent, rate: 0.95 })
                          }
                        >
                          <Volume2 className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant={saved ? "secondary" : "outline"}
                          size="sm"
                          disabled={saved || isSavingSrs}
                          onClick={() => handleAddSrs("phrase", item.id)}
                          className="gap-1 h-8 px-2.5 text-xs"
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

                    <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs space-y-0.5">
                      <p>&ldquo;{item.exampleEn}&rdquo;</p>
                      <p className="text-muted-foreground">{item.exampleSq}</p>
                    </div>
                    <div className="flex items-center gap-2 pt-0.5">
                      <a
                        href={getYouGlishUrl(item.textEn, accent)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:underline"
                      >
                        <Play className="size-3" />
                        YouGlish ({accent})
                      </a>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: GRAMMAR */}
      {tab === "grammar" && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Duke shfaqur {filteredGrammar.length} nga {grammarTopics.length} tema
            gramatikore
          </p>
          <div className="space-y-2.5">
            {filteredGrammar.map(({ unitOrder, unitTitleSq, topic }) => {
              const open = Boolean(expandedGrammar[topic.id]);
              return (
                <Card key={topic.id} className="bg-card/80">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGrammar((prev) => ({
                        ...prev,
                        [topic.id]: !open,
                      }))
                    }
                    className="w-full text-left p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{topic.titleSq}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {topic.cefr}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          Njësia {unitOrder} • {unitTitleSq}
                        </span>
                      </div>
                    </div>
                    {open ? (
                      <ChevronUp className="size-4 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronDown className="size-4 text-muted-foreground shrink-0" />
                    )}
                  </button>

                  {open && (
                    <CardContent className="px-4 pb-4 pt-0 space-y-3 border-t border-border/50 text-xs sm:text-sm">
                      <div className="space-y-1 pt-3">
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
        </div>
      )}

      {/* TAB 6: TECH & WORK PRONUNCIATION TRAPS */}
      {tab === "tech" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {TECH_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setTechCategoryFilter(cat)}
                className={cn(
                  "px-3 py-1 rounded-full text-xs border transition-colors",
                  techCategoryFilter === cat
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300 font-semibold"
                    : "bg-card border-border text-muted-foreground hover:bg-muted"
                )}
              >
                {cat === "all" ? `Të gjitha (${techJargon.length})` : cat}
              </button>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Duke shfaqur {filteredTechJargon.length} nga {techJargon.length}{" "}
            terma teknologjikë, biznesi dhe akademikë me shqiptim shpesh të
            gabuar
          </p>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredTechJargon.map((item) => {
              const saved = isSaved("vocab", item.id);
              const ipa = accent === "UK" ? item.ipaUk : item.ipaUs;
              return (
                <Card key={item.id} className="bg-card/80">
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-base">
                            {item.term}
                          </span>
                          <span className="text-xs font-mono text-muted-foreground">
                            {ipa}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {item.cefr}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {item.category}
                          </Badge>
                        </div>
                        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                          {item.meaningSq}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Dëgjo ${item.term}`}
                          onClick={() =>
                            speakEnglish(item.term, { accent, rate: 0.92 })
                          }
                        >
                          <Volume2 className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant={saved ? "secondary" : "outline"}
                          size="sm"
                          disabled={saved || isSavingSrs}
                          onClick={() => handleAddSrs("vocab", item.id)}
                          className="gap-1 h-8 px-2.5 text-xs"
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

                    <div className="rounded-lg border border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/25 px-3 py-2 text-xs">
                      <span className="font-bold text-amber-800 dark:text-amber-300">
                        Kujdes në shqiptim:{" "}
                      </span>
                      <span className="text-foreground/90">
                        {item.commonMistakeSq}
                      </span>
                    </div>

                    <div className="rounded-lg bg-muted/50 px-3 py-2 text-xs space-y-0.5">
                      <p className="text-foreground">
                        &ldquo;{item.exampleEn}&rdquo;
                      </p>
                      <p className="text-muted-foreground">{item.exampleSq}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <a
                        href={getYouGlishUrl(item.term, accent)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:underline"
                      >
                        <Play className="size-3" />
                        YouGlish ({accent})
                      </a>
                      <span className="text-muted-foreground/40 text-xs">•</span>
                      <a
                        href={getCambridgeUrl(item.term)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline"
                      >
                        <ExternalLink className="size-3" />
                        Cambridge
                      </a>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 7: CURATED RESOURCES + METHODS & FAQ */}
      {tab === "resources" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap sm:inline-flex w-full sm:w-auto rounded-xl border border-border bg-muted/40 p-1 gap-1">
              <button
                type="button"
                onClick={() => setResourceView("catalog")}
                className={cn(
                  "flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5",
                  resourceView === "catalog"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Compass className="size-3.5" />
                Katalogu ({filteredResources.length})
              </button>
              <button
                type="button"
                onClick={() => setResourceView("guides")}
                className={cn(
                  "flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5",
                  resourceView === "guides"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Lightbulb className="size-3.5" />
                Metoda & FAQ ({filteredGuides.length})
              </button>
            </div>

            {resourceView === "catalog" && (
              <button
                type="button"
                onClick={() => setFeaturedOnly((prev) => !prev)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors inline-flex items-center gap-1.5",
                  featuredOnly
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300"
                    : "bg-card border-border text-muted-foreground hover:bg-muted"
                )}
              >
                <Star className="size-3.5" />
                Vetëm të rekomanduarat
              </button>
            )}
          </div>

          {resourceView === "catalog" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {RESOURCE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setResourceCategoryFilter(cat.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-xs border transition-colors",
                      resourceCategoryFilter === cat.id
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-medium"
                        : "bg-card border-border text-muted-foreground hover:bg-muted"
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <p className="text-xs text-muted-foreground">
                Duke shfaqur {filteredResources.length} nga {resources.length}{" "}
                burime të kuruara (Spotify, podkaste, radio, YouTube, libra dhe
                mjete)
              </p>

              <div className="grid gap-3 md:grid-cols-2">
                {filteredResources.map((res) => (
                  <Card key={res.id} className="bg-card/80 flex flex-col">
                    <CardContent className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-base">
                                {res.title}
                              </span>
                              {res.featured && (
                                <Star className="size-3.5 fill-amber-400 text-amber-500" />
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline" className="text-[10px]">
                                {res.cefrMin === res.cefrMax
                                  ? res.cefrMin
                                  : `${res.cefrMin}–${res.cefrMax}`}
                              </Badge>
                              <Badge variant="secondary" className="text-[10px]">
                                {res.subCategorySq}
                              </Badge>
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                                {res.mediaType}
                              </span>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                          {res.descriptionSq}
                        </p>

                        <div className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 px-3 py-2 text-xs">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            Si ta përdorësh:{" "}
                          </span>
                          <span className="text-muted-foreground">
                            {res.howToUseSq}
                          </span>
                        </div>
                      </div>

                      <div className="pt-1">
                        <a
                          href={res.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={cn(
                            buttonVariants({ variant: "outline", size: "sm" }),
                            "gap-1.5 w-full sm:w-auto text-xs"
                          )}
                        >
                          Hap burimin
                          <ExternalLink className="size-3.5" />
                        </a>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="space-y-3">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Sparkles className="size-4 text-emerald-600" />
                  Metodat Kryesore të të Mësuarit
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {filteredGuides
                    .filter((g) => g.kind === "method")
                    .map((g) => (
                      <Card key={g.id} className="bg-card/80">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm sm:text-base">
                            {g.titleSq}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3 text-xs sm:text-sm">
                          <p className="text-muted-foreground leading-relaxed">
                            {g.summarySq}
                          </p>
                          <ul className="space-y-1.5 list-disc pl-4 text-foreground/90">
                            {g.stepsSq.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ul>
                          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-xs">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                              Këshillë në AlEng:{" "}
                            </span>
                            <span>{g.alengTipSq}</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Lightbulb className="size-4 text-amber-500" />
                  Pyetjet më të Shpeshta (FAQ)
                </h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {filteredGuides
                    .filter((g) => g.kind === "faq")
                    .map((g) => (
                      <Card key={g.id} className="bg-card/80">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm sm:text-base">
                            {g.titleSq}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3 text-xs sm:text-sm">
                          <p className="text-muted-foreground leading-relaxed">
                            {g.summarySq}
                          </p>
                          <ul className="space-y-1.5 list-disc pl-4 text-foreground/90">
                            {g.stepsSq.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ul>
                          <div className="rounded-lg bg-sky-500/10 border border-sky-500/25 px-3 py-2 text-xs">
                            <span className="font-semibold text-sky-700 dark:text-sky-300">
                              Si ndihmon AlEng:{" "}
                            </span>
                            <span>{g.alengTipSq}</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
