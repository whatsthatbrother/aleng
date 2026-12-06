export type DrillCefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export interface DictationTokenDiff {
  expected?: string;
  typed?: string;
  status: "exact" | "close" | "missing" | "extra";
}

export interface DictationGradeResult {
  accuracy: number;
  matchedCount: number;
  closeCount: number;
  totalCount: number;
  tokens: DictationTokenDiff[];
}

function normalizeQuotes(text: string): string {
  return text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
}

function tokenizeDictation(text: string): string[] {
  return normalizeQuotes(text)
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, ""))
    .filter(Boolean);
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost
      );
    }
  }
  return dp[m]![n]!;
}

function isAdjacentTransposition(a: string, b: string): boolean {
  if (a.length !== b.length || a.length < 4) return false;
  let diffs = 0;
  let first = -1;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      diffs++;
      if (first === -1) first = i;
    }
  }
  return (
    diffs === 2 &&
    first >= 0 &&
    first + 1 < a.length &&
    a[first] === b[first + 1] &&
    a[first + 1] === b[first]
  );
}

function tokenMatchQuality(
  expected: string,
  typed: string
): "exact" | "close" | null {
  if (expected === typed) return "exact";
  if (expected.replace(/'/g, "") === typed.replace(/'/g, "")) {
    return "close";
  }
  if (expected.length >= 5 && typed.length >= 4) {
    if (
      levenshtein(expected, typed) === 1 ||
      isAdjacentTransposition(expected, typed)
    ) {
      return "close";
    }
  }
  return null;
}

export function gradeDictationAnswer(
  expectedEn: string,
  userInput: string
): DictationGradeResult {
  const expectedTokens = tokenizeDictation(expectedEn);
  const typedTokens = tokenizeDictation(userInput);

  if (expectedTokens.length === 0) {
    return {
      accuracy: 0,
      matchedCount: 0,
      closeCount: 0,
      totalCount: 0,
      tokens: [],
    };
  }

  const m = expectedTokens.length;
  const n = typedTokens.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
  );

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const q = tokenMatchQuality(expectedTokens[i - 1]!, typedTokens[j - 1]!);
      if (q) {
        const weight = q === "exact" ? 10 : 7;
        dp[i]![j] = Math.max(
          dp[i - 1]![j - 1]! + weight,
          dp[i - 1]![j]!,
          dp[i]![j - 1]!
        );
      } else {
        dp[i]![j] = Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!);
      }
    }
  }

  const aligned: DictationTokenDiff[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const exp = expectedTokens[i - 1]!;
      const typ = typedTokens[j - 1]!;
      const q = tokenMatchQuality(exp, typ);
      const weight = q === "exact" ? 10 : q === "close" ? 7 : -1;
      if (q && dp[i]![j] === dp[i - 1]![j - 1]! + weight) {
        aligned.push({ expected: exp, typed: typ, status: q });
        i--;
        j--;
        continue;
      }
    }
    if (i > 0 && (j === 0 || dp[i - 1]![j]! >= dp[i]![j - 1]!)) {
      aligned.push({ expected: expectedTokens[i - 1]!, status: "missing" });
      i--;
    } else if (j > 0) {
      aligned.push({ typed: typedTokens[j - 1]!, status: "extra" });
      j--;
    }
  }

  aligned.reverse();

  let matchedCount = 0;
  let closeCount = 0;
  let extraCount = 0;
  for (const t of aligned) {
    if (t.status === "exact") matchedCount++;
    else if (t.status === "close") closeCount++;
    else if (t.status === "extra") extraCount++;
  }

  const rawPoints = Math.max(
    0,
    matchedCount + closeCount * 0.7 - extraCount * 0.25
  );
  const accuracy = Number(
    Math.min(1, Math.max(0, rawPoints / expectedTokens.length)).toFixed(2)
  );

  return {
    accuracy,
    matchedCount,
    closeCount,
    totalCount: expectedTokens.length,
    tokens: aligned,
  };
}

export interface NumberGradeResult {
  correct: boolean;
  normalizedUser: string;
}

function normalizeNumberString(raw: string): string {
  let s = raw
    .trim()
    .toLowerCase()
    .replace(/[$€£%]/g, "")
    .replace(/\s+/g, " ");

  // Convert European decimal comma inside numbers like "14,50" -> "14.50"
  s = s.replace(/(\d),(\d)/g, "$1.$2");

  // Strip thousand separators like "15,400" -> "15400" (or "1.030" -> check 3 digits? Keep decimal ".", strip space)
  // Normalize leading zero on times like "07:45" -> "7:45"
  s = s.replace(/^0(\d:\d{2})$/, "$1");

  // Trim trailing ".00" / ".0" on whole currency amounts like "12.00" -> "12"
  s = s.replace(/^(\d+)\.0+$/, "$1");

  return s.trim();
}

export function gradeNumberAnswer(
  acceptedAnswers: string[],
  userInput: string
): NumberGradeResult {
  const normalizedUser = normalizeNumberString(userInput);
  if (!normalizedUser) {
    return { correct: false, normalizedUser: "" };
  }

  const userHasTimeOrDecimal = /[:.]/.test(normalizedUser);
  const userDigits = userInput.replace(/[^0-9]/g, "");

  for (const acc of acceptedAnswers) {
    const normAcc = normalizeNumberString(acc);
    if (normalizedUser === normAcc) {
      return { correct: true, normalizedUser };
    }

    // Compare numeric values if both are simple decimals (e.g. "4.5" vs "4.50")
    if (/^\d+(\.\d+)?$/.test(normalizedUser) && /^\d+(\.\d+)?$/.test(normAcc)) {
      if (Number(normalizedUser) === Number(normAcc)) {
        return { correct: true, normalizedUser };
      }
    }

    // Phone / formatted digit groups comparison when neither is a time/decimal
    const accHasTimeOrDecimal = /[:.]/.test(normAcc);
    const accDigits = acc.replace(/[^0-9]/g, "");
    if (
      !userHasTimeOrDecimal &&
      !accHasTimeOrDecimal &&
      accDigits.length >= 4 &&
      userDigits === accDigits
    ) {
      return { correct: true, normalizedUser };
    }
  }

  return { correct: false, normalizedUser };
}

export interface VocabTestResponseItem {
  cefr: DrillCefrLevel;
  known: boolean;
}

export interface VocabBandBreakdown {
  cefr: DrillCefrLevel;
  known: number;
  total: number;
  percent: number;
}

export interface VocabSizeEstimateResult {
  estimatedWords: number;
  estimatedCefr: DrillCefrLevel;
  totalKnown: number;
  totalTested: number;
  bands: VocabBandBreakdown[];
  feedbackSq: string;
}

const VOCAB_BAND_ORDER: DrillCefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
const VOCAB_BAND_WEIGHTS: Record<DrillCefrLevel, number> = {
  A1: 600,
  A2: 900,
  B1: 1500,
  B2: 2500,
  C1: 3500,
  C2: 5000,
};

export function estimateVocabularySize(
  responses: VocabTestResponseItem[]
): VocabSizeEstimateResult {
  const counts: Record<DrillCefrLevel, { known: number; total: number }> = {
    A1: { known: 0, total: 0 },
    A2: { known: 0, total: 0 },
    B1: { known: 0, total: 0 },
    B2: { known: 0, total: 0 },
    C1: { known: 0, total: 0 },
    C2: { known: 0, total: 0 },
  };

  for (const r of responses) {
    counts[r.cefr].total += 1;
    if (r.known) counts[r.cefr].known += 1;
  }

  let rawEstimate = 0;
  let totalKnown = 0;
  let totalTested = 0;

  const bands: VocabBandBreakdown[] = VOCAB_BAND_ORDER.map((cefr) => {
    const { known, total } = counts[cefr];
    totalKnown += known;
    totalTested += total;
    const ratio = total > 0 ? known / total : 0;
    rawEstimate += ratio * VOCAB_BAND_WEIGHTS[cefr];
    return {
      cefr,
      known,
      total,
      percent: total > 0 ? Math.round(ratio * 100) : 0,
    };
  });

  const estimatedWords = Math.round(rawEstimate / 50) * 50;

  let estimatedCefr: DrillCefrLevel = "A1";
  if (estimatedWords >= 8000) estimatedCefr = "C2";
  else if (estimatedWords >= 5000) estimatedCefr = "C1";
  else if (estimatedWords >= 3000) estimatedCefr = "B2";
  else if (estimatedWords >= 1500) estimatedCefr = "B1";
  else if (estimatedWords >= 650) estimatedCefr = "A2";

  const feedbackSq =
    estimatedCefr === "A1"
      ? "Je në themelin fillestar: fjalori bazë Ogden (1,030 fjalët e para) do të të rrisë shpejt në A2."
      : estimatedCefr === "A2"
        ? "Ke një bazë të mirë komunikimi të përditshëm. Shto fjalët B1 dhe Phrasal Verbs në SRS."
        : estimatedCefr === "B1"
          ? "Fjalor i solidët bisedor! Vazhdo me podkaste dhe lexim të graduar për të kaluar në B2."
          : estimatedCefr === "B2"
            ? "Fjalor i gjerë profesional dhe bisedor. Përqendrohu te nuancat akademike dhe idiomat C1."
            : estimatedCefr === "C1"
              ? "Kompetencë e lartë gjuhësore! Përsos termat e rrallë, stilin letrar dhe ligjërimin C2."
              : "Fjalor i nivelit mjeshtëror (C2) — zotërim i gjerë nga fjalët bazë te termat e avancuar.";

  return {
    estimatedWords,
    estimatedCefr,
    totalKnown,
    totalTested,
    bands,
    feedbackSq,
  };
}
