export type PlacementCefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type PlacementSkill = "vocab" | "grammar" | "reading" | "listening";

export interface PlacementAnswerItem {
  cefr: PlacementCefr;
  skill: PlacementSkill;
  correct: boolean;
}

export interface PlacementResult {
  estimatedCefr: PlacementCefr;
  overallScore: number;
  perSkillScores: Record<PlacementSkill, number>;
  recommendationSq: string;
}

export function scorePlacementTest(
  answers: PlacementAnswerItem[]
): PlacementResult {
  const skills: PlacementSkill[] = ["vocab", "grammar", "reading", "listening"];
  const perSkillScores: Record<PlacementSkill, number> = {
    vocab: 0,
    grammar: 0,
    reading: 0,
    listening: 0,
  };

  if (answers.length === 0) {
    return {
      estimatedCefr: "A1",
      overallScore: 0,
      perSkillScores,
      recommendationSq:
        "Nis nga Njësia 1 e nivelit A1 për të ndërtuar themelin e anglishtes.",
    };
  }

  for (const skill of skills) {
    const items = answers.filter((a) => a.skill === skill);
    if (items.length > 0) {
      const ok = items.filter((a) => a.correct).length;
      perSkillScores[skill] = Number((ok / items.length).toFixed(2));
    }
  }

  const correctTotal = answers.filter((a) => a.correct).length;
  const overallScore = Number((correctTotal / answers.length).toFixed(2));

  let estimatedCefr: PlacementCefr = "A1";
  let recommendationSq =
    "Niveli yt i diagnostikuar është A1 (Fillestar). Vazhdo njësitë e A1 me radhë për një bazë të fortë.";

  if (overallScore >= 0.92) {
    estimatedCefr = "C2";
    recommendationSq =
      "Niveli yt është C2 (Mjeshtëri)! Zotëron nuancat stilistike, regjistrin e lartë dhe argumentimin; kalo te njësitë C2 dhe Provimi Final C2.";
  } else if (overallScore >= 0.8) {
    estimatedCefr = "C1";
    recommendationSq =
      "Niveli yt është C1 (I avancuar)! Kontrollon mirë përmbysjen, lidhësoren dhe diskursin akademik; sfido veten në C1–C2.";
  } else if (overallScore >= 0.65) {
    estimatedCefr = "B2";
    recommendationSq =
      "Niveli yt është B2 (Mesatar i lartë)! Ke zotëruar mirë gramatikën dhe kuptimin; shfrytëzo dialogjet, shkrimin formal dhe provimin B2.";
  } else if (overallScore >= 0.5) {
    estimatedCefr = "B1";
    recommendationSq =
      "Niveli yt është B1 (Mesatar)! Kuptohesh mirë në situata reale; fokusohu te shpejtësia në Biseda (Roleplay) dhe shkrimi i strukturuar.";
  } else if (overallScore >= 0.3) {
    estimatedCefr = "A2";
    recommendationSq =
      "Niveli yt është A2 (Bazik i përparuar)! Kalo shpejt Checkpoint-et e A1 dhe praktiko rregullisht në Lexim dhe Dëgjim.";
  }

  return {
    estimatedCefr,
    overallScore,
    perSkillScores,
    recommendationSq,
  };
}
