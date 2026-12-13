"use client";

import { useActionState, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { saveOnboardingAction, type AuthActionState } from "./actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { DailyMinutes } from "@aleng/core";
import type {
  AccentPref,
  LearningGoal,
  NativeDialect,
} from "@/lib/progress/guest-store";

interface OnboardingFormProps {
  initialDisplayName?: string;
  initialGoal?: LearningGoal;
  initialDialect?: NativeDialect;
  initialAccent?: AccentPref;
  initialDailyXp?: number;
  initialDailyMinutes?: DailyMinutes;
}

const goalOptions: Array<{ value: LearningGoal; label: string }> = [
  { value: "work", label: "Punë & Karrierë" },
  { value: "travel", label: "Udhëtim" },
  { value: "study", label: "Studime" },
  { value: "diaspora", label: "Jetë në diasporë" },
];

const dailyOptions = [
  { value: 15, label: "15 XP", note: "E lehtë (3 min)" },
  { value: 30, label: "30 XP", note: "Normale (7 min)" },
  { value: 50, label: "50 XP", note: "E shpejtë (12 min)" },
  { value: 100, label: "100 XP", note: "Intensive (20 min)" },
];

const dailyMinutesOptions: Array<{
  value: DailyMinutes;
  label: string;
  note: string;
}> = [
  { value: 15, label: "15 min/ditë", note: "Ritëm i lehtë" },
  { value: 30, label: "30 min/ditë", note: "Ritëm mesatar" },
  { value: 60, label: "60 min/ditë", note: "Kurs 90-ditor (Rekomanduar)" },
];

const initialState: AuthActionState = {};

export function OnboardingForm({
  initialDisplayName = "",
  initialGoal = "work",
  initialDialect = "tosk",
  initialAccent = "US",
  initialDailyXp = 30,
  initialDailyMinutes = 60,
}: OnboardingFormProps) {
  const [state, action, pending] = useActionState(
    saveOnboardingAction,
    initialState
  );
  const [goal, setGoal] = useState<LearningGoal>(initialGoal);
  const [dialect, setDialect] = useState<NativeDialect>(initialDialect);
  const [accent, setAccent] = useState<AccentPref>(initialAccent);
  const [dailyXp, setDailyXp] = useState<number>(initialDailyXp);
  const [dailyMinutes, setDailyMinutes] =
    useState<DailyMinutes>(initialDailyMinutes);

  return (
    <Card className="w-full max-w-lg border-border/70 bg-card/90 shadow-xl">
      <CardHeader className="space-y-1.5">
        <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <Sparkles className="h-3.5 w-3.5" />
          Personalizimi i kursit
        </div>
        <CardTitle className="text-2xl font-bold">
          Përshtate AlEng për veten
        </CardTitle>
        <CardDescription>
          Këto cilësime mund t&apos;i ndryshosh kurdo te Profili.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {state.error && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            {state.error}
          </div>
        )}

        <form action={action} className="space-y-5">
          <input type="hidden" name="goal" value={goal} />
          <input type="hidden" name="nativeDialect" value={dialect} />
          <input type="hidden" name="accentPref" value={accent} />
          <input type="hidden" name="dailyGoalXp" value={dailyXp} />
          <input type="hidden" name="dailyMinutes" value={dailyMinutes} />

          <div className="space-y-1.5">
            <Label htmlFor="displayName">Si quhesh?</Label>
            <Input
              id="displayName"
              name="displayName"
              required
              minLength={2}
              maxLength={40}
              defaultValue={initialDisplayName}
              placeholder="p.sh. Ardit"
            />
          </div>

          <div className="space-y-2">
            <Label>Qëllimi kryesor</Label>
            <div className="grid grid-cols-2 gap-2">
              {goalOptions.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setGoal(item.value)}
                  className={cn(
                    "flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors",
                    goal === item.value
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-border/70 bg-background/40 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{item.label}</span>
                  {goal === item.value && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Dialekti yt</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { value: "tosk", label: "Toskë" },
                    { value: "geg", label: "Gegë" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDialect(item.value)}
                    className={cn(
                      "rounded-xl border py-2 text-xs font-semibold transition-colors",
                      dialect === item.value
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                        : "border-border/70 text-muted-foreground"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Theksi i anglishtes</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { value: "US", label: "EN · US" },
                    { value: "UK", label: "EN · UK" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setAccent(item.value)}
                    className={cn(
                      "rounded-xl border py-2 text-xs font-semibold transition-colors",
                      accent === item.value
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                        : "border-border/70 text-muted-foreground"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Koha ditore e studimit</Label>
            <div className="grid grid-cols-3 gap-2">
              {dailyMinutesOptions.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setDailyMinutes(item.value)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-left transition-colors",
                    dailyMinutes === item.value
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-border/70 bg-background/40 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div className="text-xs font-bold">{item.label}</div>
                  <div className="text-[11px] opacity-80">{item.note}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Qëllimi ditor (XP)</Label>
            <div className="grid grid-cols-2 gap-2">
              {dailyOptions.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setDailyXp(item.value)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-left transition-colors",
                    dailyXp === item.value
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                      : "border-border/70 bg-background/40 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div className="text-xs font-bold">{item.label}</div>
                  <div className="text-[11px] opacity-80">{item.note}</div>
                </button>
              ))}
            </div>
          </div>

          <Button
            type="submit"
            disabled={pending}
            className="w-full h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
          >
            {pending ? "Duke ruajtur..." : "Ruaj dhe fillo kursin →"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
