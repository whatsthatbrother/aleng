"use client";

import { useMemo, useState } from "react";
import {
  Compass,
  ExternalLink,
  Lightbulb,
  Search,
  Sparkles,
  Star,
} from "lucide-react";
import type { CuratedResource, StudyGuideEntry } from "@aleng/content";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ResourcesCatalogProps {
  resources: CuratedResource[];
  studyGuides: StudyGuideEntry[];
}

type CefrFilter = "all" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
type ResourceView = "catalog" | "guides";

const CEFR_FILTERS: CefrFilter[] = ["all", "A1", "A2", "B1", "B2", "C1", "C2"];
const CEFR_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

const RESOURCE_CATEGORIES: Array<{ id: string; label: string }> = [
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

export function ResourcesCatalog({
  resources,
  studyGuides,
}: ResourcesCatalogProps) {
  const [view, setView] = useState<ResourceView>("catalog");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [cefrFilter, setCefrFilter] = useState<CefrFilter>("all");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(24);

  const q = query.trim().toLowerCase();

  const filteredResources = useMemo(
    () =>
      resources.filter((res) => {
        if (featuredOnly && !res.featured) return false;
        if (categoryFilter !== "all" && res.category !== categoryFilter) {
          return false;
        }
        if (!resourceMatchesCefr(res, cefrFilter)) return false;
        if (!q) return true;
        return (
          res.title.toLowerCase().includes(q) ||
          res.descriptionSq.toLowerCase().includes(q) ||
          res.subCategorySq.toLowerCase().includes(q) ||
          res.howToUseSq.toLowerCase().includes(q)
        );
      }),
    [resources, featuredOnly, categoryFilter, cefrFilter, q]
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

  return (
    <div className="space-y-5">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full mb-2">
          <Compass className="size-3.5" />
          Burime &amp; Media
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Katalogu i kuruar i anglishtes ({resources.length})
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Podkaste (Spotify/Apple), radio live, kanale YouTube, libra, mjete AI
          dhe udhëzues studimi në shqip sipas nivelit CEFR.
        </p>
      </div>

      {/* View Switcher + Featured Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap sm:inline-flex w-full sm:w-auto rounded-xl border border-border bg-muted/40 p-1 gap-1">
          <button
            type="button"
            onClick={() => setView("catalog")}
            className={cn(
              "flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5",
              view === "catalog"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Compass className="size-3.5" />
            Katalogu ({filteredResources.length})
          </button>
          <button
            type="button"
            onClick={() => setView("guides")}
            className={cn(
              "flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5",
              view === "guides"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Lightbulb className="size-3.5" />
            Metoda &amp; FAQ ({filteredGuides.length})
          </button>
        </div>

        {view === "catalog" && (
          <button
            type="button"
            onClick={() => {
              setFeaturedOnly((prev) => !prev);
              setVisibleCount(24);
            }}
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

      {/* Search & CEFR Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(24);
            }}
            placeholder="Kërko podkaste, radio, libra, YouTube..."
            className="pl-9"
          />
        </div>

        {view === "catalog" && (
          <div className="flex flex-wrap items-center gap-1.5">
            {CEFR_FILTERS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => {
                  setCefrFilter(level);
                  setVisibleCount(24);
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
        )}
      </div>

      {view === "catalog" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {RESOURCE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  setVisibleCount(24);
                }}
                className={cn(
                  "px-2.5 py-1 rounded-full text-xs border transition-colors",
                  categoryFilter === cat.id
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-medium"
                    : "bg-card border-border text-muted-foreground hover:bg-muted"
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Duke shfaqur {Math.min(visibleCount, filteredResources.length)} nga{" "}
            {filteredResources.length} burime (gjithsej {resources.length} të kuruara)
          </p>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredResources.slice(0, visibleCount).map((res) => (
              <Card key={res.id} className="bg-card/80 flex flex-col">
                <CardContent className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2 min-w-0">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-base break-words">
                          {res.title}
                        </span>
                        {res.featured && (
                          <Star className="size-3.5 fill-amber-400 text-amber-500 shrink-0" />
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

          {filteredResources.length > visibleCount && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 24)}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "text-xs font-semibold"
                )}
              >
                Shfaq 24 burime të tjera ({filteredResources.length - visibleCount} të mbetura)
              </button>
            </div>
          )}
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
  );
}
