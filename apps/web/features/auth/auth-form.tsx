"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, Mail, Sparkles, UserPlus } from "lucide-react";
import {
  signInWithMagicLinkAction,
  signInWithPasswordAction,
  signUpWithPasswordAction,
  type AuthActionState,
} from "./actions";
import { Button, buttonVariants } from "@/components/ui/button";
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

type AuthMode = "signin" | "signup" | "magic";

const initialState: AuthActionState = {};

export function AuthForm({ callbackError }: { callbackError?: string }) {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [signInState, signInAction, signInPending] = useActionState(
    signInWithPasswordAction,
    initialState
  );
  const [signUpState, signUpAction, signUpPending] = useActionState(
    signUpWithPasswordAction,
    initialState
  );
  const [magicState, magicAction, magicPending] = useActionState(
    signInWithMagicLinkAction,
    initialState
  );

  const activeState =
    mode === "signin"
      ? signInState
      : mode === "signup"
        ? signUpState
        : magicState;
  const isPending = signInPending || signUpPending || magicPending;

  return (
    <Card className="w-full max-w-md border-border/70 bg-card/90 backdrop-blur-md shadow-xl">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 font-bold text-white dark:bg-emerald-500 dark:text-zinc-950 text-lg shadow-sm">
          AE
        </div>
        <CardTitle className="text-2xl font-bold">Mirë se vjen në AlEng</CardTitle>
        <CardDescription>
          Hyr për ta ruajtur progresin në cloud ose provo kursin menjëherë si
          mysafir.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted/60 p-1">
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={cn(
              "rounded-lg py-2 text-xs font-semibold transition-colors",
              mode === "signin"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Hyr
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={cn(
              "rounded-lg py-2 text-xs font-semibold transition-colors",
              mode === "signup"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Regjistrohu
          </button>
          <button
            type="button"
            onClick={() => setMode("magic")}
            className={cn(
              "rounded-lg py-2 text-xs font-semibold transition-colors",
              mode === "magic"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Magic Link
          </button>
        </div>

        {(callbackError || activeState.error) && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            {activeState.error ??
              "Linku i hyrjes skadoi ose nuk është i vlefshëm. Provo sërish."}
          </div>
        )}

        {activeState.success && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {activeState.success}
          </div>
        )}

        <form
          action={
            mode === "signin"
              ? signInAction
              : mode === "signup"
                ? signUpAction
                : magicAction
          }
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="emri@shembull.com"
            />
          </div>

          {mode !== "magic" && (
            <div className="space-y-1.5">
              <Label htmlFor="password">Fjalëkalimi</Label>
              <Input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                placeholder="Të paktën 6 karaktere"
              />
            </div>
          )}

          <Button
            type="submit"
            disabled={isPending}
            className="w-full h-11 bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
          >
            {mode === "signin" && (
              <>
                <KeyRound className="mr-2 h-4 w-4" />
                {isPending ? "Duke hyrë..." : "Hyr në llogari"}
              </>
            )}
            {mode === "signup" && (
              <>
                <UserPlus className="mr-2 h-4 w-4" />
                {isPending ? "Duke krijuar llogarinë..." : "Krijo llogari falas"}
              </>
            )}
            {mode === "magic" && (
              <>
                <Mail className="mr-2 h-4 w-4" />
                {isPending ? "Duke dërguar..." : "Dërgo linkun në email"}
              </>
            )}
          </Button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border/70" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2.5 text-muted-foreground">ose</span>
          </div>
        </div>

        <Link
          href="/learn"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "w-full h-11 font-semibold justify-between px-4"
          )}
        >
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Vazhdo si mysafir
          </span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
