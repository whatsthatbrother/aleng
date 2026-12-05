import { getLessonsForUnit, getLevel } from "@aleng/content";
import { UnitPathMap } from "@/features/path/unit-path-map";

export default function LearnPage() {
  const levelA1 = getLevel("A1");
  const unit01Lessons = getLessonsForUnit("unit-01-hello");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Rruga e Mësimit</h1>
        <p className="text-sm text-muted-foreground">
          Ndjek hapat me radhë: çdo njësi hapet pas përfundimit të njësisë së
          mëparshme.
        </p>
      </div>

      <UnitPathMap level={levelA1} activeUnitLessons={unit01Lessons} />
    </div>
  );
}
