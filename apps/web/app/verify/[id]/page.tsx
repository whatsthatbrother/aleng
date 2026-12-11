import Link from "next/link";
import { ArrowLeft, Award, CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const skillLabelsSq: Record<string, string> = {
  vocab: "Fjalori",
  grammar: "Gramatika",
  reading: "Leximi",
  listening: "Dëgjimi",
  writing: "Shkrimi",
};

interface PublicCertificateRecord {
  id: string;
  test_id: string;
  cefr: string;
  overall_score: number;
  per_skill_scores: Record<string, number>;
  holder_name: string;
  issued_at: string;
}

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let cert: PublicCertificateRecord | null = null;

  if (UUID_REGEX.test(id)) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data } = await supabase.rpc("get_public_certificate", {
        p_cert_id: id,
      });
      if (data && typeof data === "object" && "id" in data) {
        cert = data as PublicCertificateRecord;
      }
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-lg space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          AlEng Kryefaqja
        </Link>

        {cert ? (
          <Card className="border-2 border-emerald-500/45 bg-gradient-to-br from-emerald-50/70 via-card to-amber-50/30 dark:from-emerald-950/30 dark:to-amber-950/15 shadow-lg">
            <CardHeader className="text-center space-y-2 pb-3">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                <ShieldCheck className="h-8 w-8" />
              </div>
              <Badge className="mx-auto bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950 font-bold gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Certifikatë e Verifikuar — AlEng
              </Badge>
              <CardTitle className="text-xl font-extrabold">
                Niveli CEFR {cert.cefr}
              </CardTitle>
              <CardDescription className="text-sm text-foreground font-semibold">
                Lëshuar për: {cert.holder_name}{" "}
                <span className="block text-xs font-normal text-muted-foreground mt-0.5">
                  (Emri i deklaruar nga nxënësi)
                </span>
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <Badge variant="secondary" className="font-bold">
                  <Award className="mr-1 h-3.5 w-3.5" />
                  Rezultati: {Math.round(cert.overall_score * 100)}%
                </Badge>
                <Badge variant="outline" className="font-mono text-[11px]">
                  Data: {cert.issued_at.slice(0, 10)}
                </Badge>
              </div>

              <div className="space-y-2.5 rounded-xl border border-border/70 bg-background/70 p-3.5">
                {(["vocab", "grammar", "reading", "listening", "writing"] as const).map(
                  (sk) => {
                    const rawVal = cert.per_skill_scores?.[sk] ?? 0;
                    const pct = Math.round(rawVal * 100);
                    return (
                      <div key={sk} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>{skillLabelsSq[sk]}</span>
                          <span>{pct}%</span>
                        </div>
                        <Progress value={pct} className="h-2" />
                      </div>
                    );
                  }
                )}
              </div>

              <p className="text-center font-mono text-[11px] text-muted-foreground break-all">
                ID Verifikimi: {cert.id}
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-rose-500/40 bg-rose-50/40 dark:bg-rose-950/20">
            <CardHeader className="text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <XCircle className="h-6 w-6" />
              </div>
              <CardTitle className="text-lg font-bold">
                Certifikata nuk u gjet
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Kodi i verifikimit nuk përputhet me asnjë certifikatë të lëshuar
                nga AlEng.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Link
                href="/exams"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "font-semibold"
                )}
              >
                Shiko Provimet Finale
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
