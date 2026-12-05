import { User } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ProfilePage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Profili &amp; Statistikat</h1>
      <Card>
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
            <User className="h-5 w-5" />
          </div>
          <CardTitle>Së shpejti — Profili yt në AlEng</CardTitle>
          <CardDescription>
            Këtu do të menaxhosh theksin e preferuar (US/UK), qëllimin ditor të
            XP-së, streak-un dhe radarin e 4 aftësive.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Lidhet me Supabase Auth në Fazën 1.
        </CardContent>
      </Card>
    </div>
  );
}
