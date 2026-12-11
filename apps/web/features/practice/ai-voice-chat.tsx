"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Languages,
  MessageSquare,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { CefrLevel } from "@aleng/content";
import {
  isSpeechRecognitionSupported,
  listenOnceEnglish,
} from "@/lib/speech/stt";
import { speakEnglish, stopSpeaking } from "@/lib/speech/tts";
import {
  saveGuestPrefs,
  useGuestState,
  type AccentPref,
} from "@/lib/progress/guest-store";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface AiVoiceChatProps {
  isAuthenticated: boolean;
  initialAccent?: AccentPref;
  initialCefr: CefrLevel;
}

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  translationSq?: string;
  correctionSq?: string | null;
  naturalAlternativeEn?: string | null;
}

const TOPICS = [
  { id: "Bisedë e lirë e përditshme", label: "Bisedë e lirë" },
  { id: "Intervistë pune në anglisht", label: "Intervistë pune" },
  { id: "Udhëtim, aeroport dhe hotel", label: "Udhëtim & aeroport" },
  { id: "Standup dhe takim në zyrë IT", label: "Standup / Zyrë IT" },
  { id: "Kafene me miq", label: "Kafene & miq" },
  { id: "Opinion dhe debat i qetë", label: "Opinion & debat" },
];

const CEFR_OPTIONS: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

const STARTER_BY_TOPIC: Record<string, { en: string; sq: string }> = {
  "Bisedë e lirë e përditshme": {
    en: "Hi! How has your day been going so far?",
    sq: "Përshëndetje! Si po të shkon dita deri tani?",
  },
  "Intervistë pune në anglisht": {
    en: "Thanks for joining today! Could you briefly tell me about your background and current role?",
    sq: "Faleminderit që u bashkove sot! A mund të më tregosh shkurtimisht për përvojën dhe rolin tënd aktual?",
  },
  "Udhëtim, aeroport dhe hotel": {
    en: "Good afternoon, welcome to the check-in desk! Where are you flying today?",
    sq: "Mirëdita, mirë se erdhët në sportelin e check-in! Ku po fluturoni sot?",
  },
  "Standup dhe takim në zyrë IT": {
    en: "Morning! What did you wrap up yesterday, and what's your main focus today?",
    sq: "Mirëmëngjes! Çfarë mbylle dje dhe cili është fokusi yt kryesor sot?",
  },
  "Kafene me miq": {
    en: "Hey, great to catch up! What have you been watching or reading lately?",
    sq: "Hej, sa mirë që po shihemi! Çfarë ke parë ose lexuar kohët e fundit?",
  },
  "Opinion dhe debat i qetë": {
    en: "Do you think working remotely makes teams happier, or do offices still matter?",
    sq: "A mendon se puna në distancë i bën ekipet më të lumtura, apo zyrat kanë ende rëndësi?",
  },
};

export function AiVoiceChat({
  isAuthenticated,
  initialAccent,
  initialCefr,
}: AiVoiceChatProps) {
  const guest = useGuestState();
  const [accentOverride, setAccentOverride] = useState<AccentPref | null>(
    initialAccent ?? null
  );
  const accent: AccentPref = accentOverride ?? guest.accentPref;

  const sttSupported = useSyncExternalStore(
    () => () => {},
    isSpeechRecognitionSupported,
    () => false
  );

  const [topic, setTopic] = useState(TOPICS[0]!.id);
  const [cefr, setCefr] = useState<CefrLevel>(initialCefr);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [showTranslations, setShowTranslations] = useState(true);
  const [inputValue, setInputValue] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const initialStarter = STARTER_BY_TOPIC[TOPICS[0]!.id]!;
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: "init-1",
      role: "assistant",
      text: initialStarter.en,
      translationSq: initialStarter.sq,
    },
  ]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const toggleAccent = () => {
    const next: AccentPref = accent === "US" ? "UK" : "US";
    setAccentOverride(next);
    if (!isAuthenticated) saveGuestPrefs({ accentPref: next });
  };

  const resetConversation = (nextTopic: string) => {
    stopSpeaking();
    setTopic(nextTopic);
    setErrorMsg(null);
    const starter = STARTER_BY_TOPIC[nextTopic] ?? STARTER_BY_TOPIC[TOPICS[0]!.id]!;
    setMessages([
      {
        id: `init-${nextTopic}`,
        role: "assistant",
        text: starter.en,
        translationSq: starter.sq,
      },
    ]);
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isSending) return;

    setErrorMsg(null);
    setInputValue("");
    const userTurn: ChatTurn = {
      id: `u-${new Date().getTime()}`,
      role: "user",
      text: trimmed,
    };
    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setIsSending(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          cefr,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          userMessage: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Nuk u arrit të dërgohet mesazhi.");
        return;
      }

      const aiTurn: ChatTurn = {
        id: `a-${new Date().getTime()}`,
        role: "assistant",
        text: data.replyEn,
        translationSq: data.translationSq,
        correctionSq: data.correctionSq,
        naturalAlternativeEn: data.naturalAlternativeEn,
      };
      setMessages((prev) => [...prev, aiTurn]);

      if (autoSpeak && data.replyEn) {
        speakEnglish(data.replyEn, { accent, rate: 0.96 });
      }
    } catch {
      setErrorMsg("Gabim rrjeti gjatë bisedës me AI.");
    } finally {
      setIsSending(false);
    }
  };

  const handleVoiceInput = async () => {
    if (isListening || isSending) return;
    setErrorMsg(null);
    setIsListening(true);
    try {
      const res = await listenOnceEnglish(accent, 8000);
      if ("error" in res) {
        setErrorMsg(res.error);
        return;
      }
      await sendMessage(res.transcript);
    } finally {
      setIsListening(false);
    }
  };

  return (
    <div className="space-y-4">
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

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={autoSpeak ? "secondary" : "outline"}
            size="sm"
            onClick={() => setAutoSpeak((v) => !v)}
            className="gap-1.5 text-xs"
          >
            <Volume2 className="size-3.5" />
            Auto-Zë: {autoSpeak ? "Po" : "Jo"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleAccent}
            className="gap-1.5 text-xs"
          >
            Theksi: {accent}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowTranslations((s) => !s)}
            className="gap-1 text-xs"
          >
            <Languages className="size-3.5" />
            {showTranslations ? "Fshih shqip" : "Shfaq shqip"}
          </Button>
        </div>
      </div>

      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2.5 py-1 rounded-full mb-2">
          <MessageSquare className="size-3.5" />
          Free AI Voice Chat
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          Bisedë e lirë me zë &amp; korrigjime në kohë reale
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Zgjidh një temë, fol me mikrofon ose shkruaj në anglisht — partneri
          AI të përgjigjet me zë dhe sugjeron forma më natyrale.
        </p>
      </div>

      {/* Topic & CEFR Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => resetConversation(t.id)}
              className={cn(
                "px-3 py-1 rounded-full text-xs border transition-colors",
                topic === t.id
                  ? "bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300 font-semibold"
                  : "bg-card border-border text-muted-foreground hover:bg-muted"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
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

      {/* Chat Stream */}
      <Card className="bg-card/90">
        <CardContent className="p-4 space-y-3">
          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "rounded-2xl border p-3.5 space-y-2 max-w-[92%] break-words",
                  msg.role === "assistant"
                    ? "bg-sky-500/5 border-sky-500/25 mr-auto"
                    : "bg-emerald-500/10 border-emerald-500/30 ml-auto"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                    {msg.role === "assistant" ? (
                      <>
                        <Bot className="size-3.5 text-sky-500" />
                        Partneri AI ({cefr})
                      </>
                    ) : (
                      "Ti"
                    )}
                  </span>

                  <button
                    type="button"
                    aria-label="Dëgjo mesazhin"
                    onClick={() => speakEnglish(msg.text, { accent, rate: 0.96 })}
                    className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted"
                  >
                    <Volume2 className="size-3.5" />
                  </button>
                </div>

                <p className="text-sm leading-relaxed font-medium">
                  {msg.text}
                </p>

                {showTranslations && msg.translationSq && (
                  <p className="text-xs text-muted-foreground">
                    {msg.translationSq}
                  </p>
                )}

                {(msg.correctionSq || msg.naturalAlternativeEn) && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/25 p-2.5 text-xs space-y-1">
                    <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                      <Sparkles className="size-3.5" />
                      Sugjerim i shpejtë:
                    </div>
                    {msg.naturalAlternativeEn && (
                      <p className="font-medium text-emerald-700 dark:text-emerald-300">
                        Më natyrale: &ldquo;{msg.naturalAlternativeEn}&rdquo;
                      </p>
                    )}
                    {msg.correctionSq && (
                      <p className="text-muted-foreground">{msg.correctionSq}</p>
                    )}
                  </div>
                )}
              </div>
            ))}

            {isSending && (
              <div className="text-xs text-muted-foreground italic px-2">
                Partneri AI po mendon përgjigjen...
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(inputValue);
            }}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2 border-t border-border/60"
          >
            {sttSupported && (
              <Button
                type="button"
                variant={isListening ? "destructive" : "secondary"}
                onClick={() => void handleVoiceInput()}
                disabled={isSending}
                className="gap-1.5 shrink-0"
              >
                <Mic className="size-4" />
                {isListening ? "Duke dëgjuar..." : "Fol me mikrofon"}
              </Button>
            )}

            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={isSending}
              placeholder="Shkruaj përgjigjen tënde në anglisht..."
              className="w-full sm:w-auto sm:flex-1 min-w-0"
            />

            <Button
              type="submit"
              disabled={!inputValue.trim() || isSending}
              className="gap-1.5 shrink-0"
            >
              <Send className="size-4" />
              Dërgo
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Fillo bisedë të re"
              onClick={() => resetConversation(topic)}
            >
              <RotateCcw className="size-4" />
            </Button>
          </form>

          {!sttSupported && (
            <Badge variant="outline" className="text-[10px]">
              Shfletuesi aktual mbështet bisedën me shkrim + dëgjimin me AI Voice (për mikrofon përdor Chrome/Edge).
            </Badge>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
