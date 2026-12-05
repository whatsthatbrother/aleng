"use client";

import { useMemo, useState } from "react";
import { AlertCircle, RotateCcw } from "lucide-react";
import type { SrsCatalog } from "@aleng/content";
import { useGuestState, type AccentPref } from "@/lib/progress/guest-store";
import { SrsSession } from "./srs-session";
import { MistakesPractice } from "./mistakes-practice";
import type { MistakeRecord, SrsCardRecord } from "./types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ReviewHubProps {
  catalog: SrsCatalog;
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
  initialNowIso: string;
  serverCards: SrsCardRecord[];
  serverMistakes: MistakeRecord[];
}

export function ReviewHub({
  catalog,
  isAuthenticated,
  initialAccent,
  initialNowIso,
  serverCards,
  serverMistakes,
}: ReviewHubProps) {
  const guest = useGuestState();
  const [tab, setTab] = useState<"srs" | "mistakes">("srs");
  const [authCards, setAuthCards] = useState<SrsCardRecord[]>(serverCards);
  const [authMistakes, setAuthMistakes] =
    useState<MistakeRecord[]>(serverMistakes);

  const accent: AccentPref = initialAccent ?? guest.accentPref;

  const cards: SrsCardRecord[] = useMemo(() => {
    if (isAuthenticated) return authCards;
    return Object.values(guest.srsCards);
  }, [isAuthenticated, authCards, guest.srsCards]);

  const mistakes: MistakeRecord[] = useMemo(() => {
    if (isAuthenticated) return authMistakes;
    return guest.mistakes;
  }, [isAuthenticated, authMistakes, guest.mistakes]);

  const dueCount = useMemo(() => {
    const nowMs = new Date(initialNowIso).getTime();
    return cards.filter((c) => new Date(c.due).getTime() <= nowMs).length;
  }, [cards, initialNowIso]);

  const unresolvedExerciseCount = useMemo(() => {
    const ids = new Set(
      mistakes.filter((m) => !m.resolved).map((m) => m.exerciseId)
    );
    return ids.size;
  }, [mistakes]);

  const handleCardUpdated = (updated: SrsCardRecord) => {
    if (isAuthenticated) {
      setAuthCards((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
    }
  };

  const handleMistakeResolved = (exerciseId: string) => {
    if (isAuthenticated) {
      setAuthMistakes((prev) =>
        prev.map((m) =>
          m.exerciseId === exerciseId ? { ...m, resolved: true } : m
        )
      );
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Përsëritja (SRS) &amp; Gabimet
        </h1>
        <p className="text-sm text-muted-foreground">
          Mbaj fjalët në kujtesë me algoritmin FSRS dhe rikupero gabimet e tua
          tipike.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/70 p-1">
        <button
          type="button"
          onClick={() => setTab("srs")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs sm:text-sm font-semibold transition-colors",
            tab === "srs"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <RotateCcw className="h-4 w-4" />
          <span>Kartat SRS</span>
          {dueCount > 0 && (
            <Badge className="bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950 px-1.5 py-0 text-[10px]">
              {dueCount}
            </Badge>
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab("mistakes")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs sm:text-sm font-semibold transition-colors",
            tab === "mistakes"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <AlertCircle className="h-4 w-4" />
          <span>Gabimet e mia</span>
          {unresolvedExerciseCount > 0 && (
            <Badge className="bg-rose-600 text-white px-1.5 py-0 text-[10px]">
              {unresolvedExerciseCount}
            </Badge>
          )}
        </button>
      </div>

      {tab === "srs" ? (
        <SrsSession
          cards={cards}
          catalog={catalog}
          accent={accent}
          isAuthenticated={isAuthenticated}
          initialNowIso={initialNowIso}
          onCardUpdated={handleCardUpdated}
        />
      ) : (
        <MistakesPractice
          mistakes={mistakes}
          catalog={catalog}
          accent={accent}
          isAuthenticated={isAuthenticated}
          onMistakeResolved={handleMistakeResolved}
        />
      )}
    </div>
  );
}
