import { RotateCcw } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ReviewPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Përsëritja (SRS)</h1>
      <Card>
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
            <RotateCcw className="h-5 w-5" />
          </div>
          <CardTitle>Së shpejti — FSRS &amp; Gabimet e mia</CardTitle>
          <CardDescription>
            Këtu do të shfaqen kartat ditore të fjalorit (FSRS), frazat dhe
            ushtrimet e personalizuara nga gabimet e tua të fundit.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Planifikuar në Fazën 1 dhe Fazën 3.
        </CardContent>
      </Card>
    </div>
  );
}
