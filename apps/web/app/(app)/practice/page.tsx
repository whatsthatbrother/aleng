import { Mic } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function PracticePage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Praktiko Aftësitë</h1>
      <Card>
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
            <Mic className="h-5 w-5" />
          </div>
          <CardTitle>Së shpejti — Dëgjim, Shqiptim, Speaking &amp; Shkrim</CardTitle>
          <CardDescription>
            Dialogje me shpejtësi të kontrolluar, krahasim fonetik me mikrofon,
            skenarë realë me AI dhe korrigjime shkrimi.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Planifikuar në Fazën 2 dhe Fazën 3.
        </CardContent>
      </Card>
    </div>
  );
}
