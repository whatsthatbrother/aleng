export default function AppLoading() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Duke ngarkuar">
      <div className="space-y-2">
        <div className="h-5 w-28 rounded-full bg-muted" />
        <div className="h-7 w-64 rounded-lg bg-muted" />
        <div className="h-4 w-80 max-w-full rounded bg-muted/70" />
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="h-9 w-28 rounded-xl bg-muted" />
        <div className="h-9 w-28 rounded-xl bg-muted/80" />
        <div className="h-9 w-24 rounded-xl bg-muted/60" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border/60 bg-card/60 p-4 space-y-3"
          >
            <div className="h-5 w-3/4 rounded bg-muted" />
            <div className="flex gap-1.5">
              <div className="h-4 w-10 rounded bg-muted/80" />
              <div className="h-4 w-20 rounded bg-muted/70" />
            </div>
            <div className="space-y-1.5">
              <div className="h-3.5 w-full rounded bg-muted/60" />
              <div className="h-3.5 w-5/6 rounded bg-muted/60" />
            </div>
            <div className="h-8 w-28 rounded-lg bg-muted/80" />
          </div>
        ))}
      </div>
    </div>
  );
}
