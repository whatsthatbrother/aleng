import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  GraduationCap,
  Headphones,
  MessageSquare,
  Mic,
  Sparkles,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const highlights = [
  {
    icon: Brain,
    title: "Gramatikë e menduar për shqipfolës",
    description:
      "Shpjegime të qarta në shqip me fokus te gabimet tipike: 'Am student' → 'I am a student', nyjat a/an/the dhe rendi i fjalëve.",
  },
  {
    icon: Sparkles,
    title: "Fjalor me Spaced Repetition (FSRS)",
    description:
      "Përsëritje inteligjente me shqiptim nativ US & UK që fjalët të mbesin në kujtesën afatgjatë.",
  },
  {
    icon: MessageSquare,
    title: "Anglishte reale, jo vetëm libra",
    description:
      "Fraza të përditshme, idioma dhe shprehje rruge apo pune si 'How's it going?' dhe 'Have a good one!'.",
  },
  {
    icon: Mic,
    title: "Dëgjim, Shqiptim & AI Tutor",
    description:
      "Ushtro tingujt e vështirë (w/v, æ, r), bisedo në skenarë realë dhe merr korrigjime në kohë reale.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 font-bold text-zinc-950 shadow-sm">
              AE
            </div>
            <span className="text-lg font-bold tracking-tight">AlEng</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle className="h-8 w-8 rounded-lg" />
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "font-semibold"
              )}
            >
              Hyr
            </Link>
            <Link
              href="/login"
              className={cn(
                buttonVariants({ size: "sm" }),
                "bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold"
              )}
            >
              Fillo falas
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden px-4 pt-12 pb-16 sm:pt-20 sm:pb-24">
          <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-72 max-w-2xl rounded-full bg-emerald-500/15 blur-3xl" />

          <div className="relative mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-600/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              Ekskluzivisht për shqipfolës • A1 → C2
            </div>

            <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-5xl">
              Mëso anglisht nga zero deri në rrjedhshmëri
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-pretty text-base text-muted-foreground sm:text-lg">
              Kursi i parë i ndërtuar posaçërisht për shqiptarët: fjalor me SRS,
              gramatikë kontrastive shqip–anglisht, fraza reale, dëgjim,
              shqiptim dhe praktikë bisede me AI.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "w-full sm:w-auto bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 font-semibold px-7 h-12 text-base shadow-lg shadow-emerald-500/20"
                )}
              >
                Fillo falas
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "w-full sm:w-auto h-12 px-6 text-base"
                )}
              >
                Shiko hartën e kurseve (A1–C2)
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                72 njësi (A1–C2)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                6 Provime Finale &amp; Certifikata
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Headphones className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                Audio US &amp; UK
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold">
              <Link
                href="/placement"
                prefetch={false}
                className="text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Testi i Nivelit (A1–C2) →
              </Link>
              <span className="text-border">•</span>
              <Link
                href="/exams"
                prefetch={false}
                className="text-indigo-700 dark:text-indigo-400 hover:underline"
              >
                Provimet Finale &amp; Certifikatat →
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-20">
          <div className="grid gap-4 sm:grid-cols-2">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.title}
                  className="border-border/70 bg-card/70 backdrop-blur-sm"
                >
                  <CardHeader className="pb-2">
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="text-base sm:text-lg">
                      {item.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm leading-relaxed">
                      {item.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card className="mt-6 border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-950/20">
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  <BookOpen className="h-4 w-4" />
                  Shembull kontrastiv në AlEng
                </div>
                <p className="text-sm sm:text-base font-medium">
                  <span className="text-rose-600 dark:text-rose-400 line-through mr-2">
                    Am student.
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    I am a student.
                  </span>
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Në shqip përemri shpesh hiqet, por në anglisht kryefjala dhe
                  nyja &apos;a&apos; janë të detyrueshme.
                </p>
              </div>
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ variant: "secondary" }),
                  "shrink-0 font-semibold"
                )}
              >
                Fillo njësinë e parë
              </Link>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
        AlEng • Platforma e mësimit të anglishtes për shqipfolës
      </footer>
    </div>
  );
}
