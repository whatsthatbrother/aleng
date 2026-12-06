"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, Mail, Sparkles, UserPlus } from "lucide-react";
import {
  signInWithGoogleAction,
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
  const [googleState, googleAction, googlePending] = useActionState(
    signInWithGoogleAction,
    initialState
  );

  const activeState =
    mode === "signin"
      ? signInState
      : mode === "signup"
        ? signUpState
        : magicState;
  const isPending =
    signInPending || signUpPending || magicPending || googlePending;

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

        {(callbackError || activeState.error || googleState.error) && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            {googleState.error ??
              activeState.error ??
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

        <form action={googleAction}>
          <Button
            type="submit"
            variant="outline"
            disabled={isPending}
            className="w-full h-11 font-semibold justify-center gap-2.5 px-4"
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
            >
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>
              {googlePending ? "Duke hapur Google..." : "Vazhdo me Google"}
            </span>
          </Button>
        </form>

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
