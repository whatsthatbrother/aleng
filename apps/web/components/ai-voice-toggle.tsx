"use client";

import { AudioLines, Volume2 } from "lucide-react";
import { setAiVoiceEnabled, useAiVoiceEnabled } from "@/lib/speech/tts";
import { cn } from "@/lib/utils";

export function AiVoiceToggle({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const active = useAiVoiceEnabled();

  return (
    <button
      type="button"
      onClick={() => setAiVoiceEnabled(!active)}
      suppressHydrationWarning
      aria-label={
        active
          ? "Çaktivizo Zërin AI (kalo te zëri i shfletuesit)"
          : "Aktivizo Zërin AI (Gemini)"
      }
      title={
        active
          ? "Zëri AI (Gemini) aktiv — kliko për zërin e shfletuesit"
          : "Zëri i shfletuesit — kliko për Zërin AI (Gemini)"
      }
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors",
        active
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
          : "border-border/70 bg-card text-muted-foreground hover:text-foreground",
        compact ? "h-8 px-2.5 rounded-full" : "w-full px-3 py-2",
        className
      )}
    >
      {active ? (
        <AudioLines className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Volume2 className="h-3.5 w-3.5 shrink-0" />
      )}
      {compact ? (
        <span>AI</span>
      ) : (
        <span suppressHydrationWarning>
          {active ? "Zëri AI: Aktiv" : "Zëri: Shfletues"}
        </span>
      )}
    </button>
  );
}
