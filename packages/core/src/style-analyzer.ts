export interface AlbanianCalqueHit {
  matched: string;
  fixEn: string;
  explanationSq: string;
}

export interface WritingStyleAnalysis {
  wordCount: number;
  sentenceCount: number;
  avgWordsPerSentence: number;
  clarityScore: number;
  readabilityLabelSq: string;
  longSentences: string[];
  passiveVoices: string[];
  weakAdverbs: string[];
  albanianCalques: AlbanianCalqueHit[];
  summarySq: string;
}

const ADJECTIVE_PARTICIPLES = new Set([
  "interested",
  "tired",
  "excited",
  "married",
  "bored",
  "worried",
  "confused",
  "satisfied",
  "pleased",
  "surprised",
  "disappointed",
  "crowded",
  "prepared",
]);

const WEAK_ADVERB_RE =
  /\b(really|very|actually|literally|basically|extremely)\b/gi;

const CALQUE_RULES: Array<{
  pattern: RegExp;
  fixEn: string;
  explanationSq: string;
}> = [
  {
    pattern: /\bhave\s+\d+\s+years(\s+old)?\b/gi,
    fixEn: "am/is [age] years old",
    explanationSq:
      "Në anglisht mosha shprehet me foljen 'to be' ('I am 22 years old'), jo me 'have'.",
  },
  {
    pattern: /\bmake\s+(a\s+)?photos?\b/gi,
    fixEn: "take a photo / take photos",
    explanationSq:
      "Në anglisht përdoret 'take a photo' (jo 'make a photo' si në shqip 'bëj foto').",
  },
  {
    pattern: /\bdrink\s+(a\s+)?(cigarette|cigarettes|medicine|pills?|coffee)\b/gi,
    fixEn: "smoke a cigarette / take medicine (only 'drink' for liquids)",
    explanationSq:
      "'Drink' përdoret vetëm për lëngje: cigaret pihen me 'smoke', ilaçet merren me 'take'.",
  },
  {
    pattern: /\b(open|close)\s+the\s+(light|lights|tv|television|radio)\b/gi,
    fixEn: "turn on / turn off the light / TV",
    explanationSq:
      "Për dritat dhe pajisjet thuhet 'turn on / turn off', jo 'open / close'.",
  },
  {
    pattern: /\b(informations|advices|homeworks|equipments)\b/gi,
    fixEn: "information / advice / homework / equipment (uncountable)",
    explanationSq:
      "Këto emra janë të panumërueshëm në anglisht dhe nuk marrin '-s' në shumës.",
  },
  {
    pattern: /\bdepends?\s+of\b/gi,
    fixEn: "depend(s) on",
    explanationSq:
      "Folja 'depend' lidhet gjithmonë me parafjalën 'on' ('It depends on...'), jo 'of'.",
  },
  {
    pattern: /\binterested\s+for\b/gi,
    fixEn: "interested in",
    explanationSq:
      "Shprehja e saktë është 'interested in', jo 'interested for'.",
  },
  {
    pattern: /\barrived?\s+to\b/gi,
    fixEn: "arrive at / arrive in",
    explanationSq:
      "'Arrive' përdor 'in' (qytete/vende) ose 'at' (vende të vogla/stacione), jo 'to'.",
  },
  {
    pattern: /\bexplain\s+me\b/gi,
    fixEn: "explain to me",
    explanationSq:
      "Folja 'explain' kërkon parafjalën 'to': 'explain to me' (ose 'explain this to me').",
  },
  {
    pattern: /\bmore\s+(better|easier|faster|cheaper|stronger|bigger)\b/gi,
    fixEn: "better / easier / faster (or 'much better')",
    explanationSq:
      "Mos bashko 'more' me formën krahasore '-er'; përdor vetëm 'better' ose 'much better'.",
  },
  {
    pattern: /\bin\s+the\s+same\s+time\b/gi,
    fixEn: "at the same time",
    explanationSq:
      "Shprehja natyrale në anglisht është 'at the same time', jo 'in the same time'.",
  },
  {
    pattern: /\b(i|we|they)\s+(am|are)\s+agree\b/gi,
    fixEn: "I agree / we agree",
    explanationSq:
      "'Agree' është folje në anglisht: thuhet 'I agree', jo 'I am agree'.",
  },
];

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function countWords(text: string): number {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  return tokens.length;
}

export function analyzeWritingStyle(text: string): WritingStyleAnalysis {
  const trimmed = text.trim();
  const wordCount = trimmed ? countWords(trimmed) : 0;
  const sentences = trimmed ? splitSentences(trimmed) : [];
  const sentenceCount = Math.max(sentences.length, trimmed ? 1 : 0);
  const avgWordsPerSentence =
    sentenceCount > 0 ? Number((wordCount / sentenceCount).toFixed(1)) : 0;

  const longSentences: string[] = [];
  for (const s of sentences) {
    if (countWords(s) >= 22) {
      longSentences.push(s);
    }
  }

  const passiveVoices: string[] = [];
  const passiveRegex =
    /\b(?:is|are|was|were|been|being|be)\s+([a-z]+ed|written|spoken|taken|given|made|done|built|shown|seen|known|sent|told)\b/gi;
  let pm: RegExpExecArray | null;
  while ((pm = passiveRegex.exec(trimmed)) !== null) {
    const participle = (pm[1] ?? "").toLowerCase();
    if (!ADJECTIVE_PARTICIPLES.has(participle)) {
      passiveVoices.push(pm[0]);
    }
  }

  const weakAdverbs: string[] = [];
  let am: RegExpExecArray | null;
  while ((am = WEAK_ADVERB_RE.exec(trimmed)) !== null) {
    weakAdverbs.push(am[0].toLowerCase());
  }

  const albanianCalques: AlbanianCalqueHit[] = [];
  for (const rule of CALQUE_RULES) {
    rule.pattern.lastIndex = 0;
    let cm: RegExpExecArray | null;
    while ((cm = rule.pattern.exec(trimmed)) !== null) {
      albanianCalques.push({
        matched: cm[0],
        fixEn: rule.fixEn,
        explanationSq: rule.explanationSq,
      });
    }
  }

  let penalty = 0;
  penalty += longSentences.length * 10;
  penalty += passiveVoices.length * 6;
  penalty += Math.max(0, weakAdverbs.length - 1) * 5;
  penalty += albanianCalques.length * 14;
  if (avgWordsPerSentence > 20) {
    penalty += Math.round((avgWordsPerSentence - 20) * 1.5);
  }
  if (wordCount > 0 && wordCount < 10) {
    penalty += 15;
  }

  const clarityScore = wordCount === 0 ? 0 : Math.max(15, Math.min(100, 100 - penalty));

  const readabilityLabelSq =
    clarityScore >= 85
      ? "Stil i pastër dhe i rrjedhshëm"
      : clarityScore >= 65
        ? "Stil i mirë, me disa detaje për t'u holluar"
        : "Ka nevojë për thjeshtim dhe shmangie kalkesh";

  const issueCount =
    longSentences.length +
    passiveVoices.length +
    weakAdverbs.length +
    albanianCalques.length;

  const summarySq =
    wordCount === 0
      ? "Shkruaj disa fjali në anglisht për analizën e stilit."
      : issueCount === 0
        ? `Shkrim shumë i pastër (${wordCount} fjalë, mesatarisht ${avgWordsPerSentence} fjalë/fjali) — zero kalke nga shqipja!`
        : `Analizuam ${wordCount} fjalë: ${albanianCalques.length} shprehje nga shqipja (BeLikeNative), ${longSentences.length} fjali të gjata, ${passiveVoices.length} forma pësore dhe ${weakAdverbs.length} ndajfolje të dobëta.`;

  return {
    wordCount,
    sentenceCount,
    avgWordsPerSentence,
    clarityScore,
    readabilityLabelSq,
    longSentences,
    passiveVoices,
    weakAdverbs,
    albanianCalques,
    summarySq,
  };
}

export interface IntlMiniExamScoreInput {
  examType: "IELTS" | "TOEFL";
  readingCorrect: number;
  readingTotal: number;
  listeningCorrect: number;
  listeningTotal: number;
  writingScore: number; // 0..1
}

export interface IntlMiniExamScoreResult {
  headlineScore: string;
  cefrEquivalent: "A2" | "B1" | "B2" | "C1" | "C2";
  accuracyPercent: number;
  readingLabel: string;
  listeningLabel: string;
  writingLabel: string;
  feedbackSq: string;
}

function roundHalfBand(val: number): number {
  const clamped = Math.min(9.0, Math.max(4.0, val));
  return Math.round(clamped * 2) / 2;
}

export function scoreIntlMiniExam(
  input: IntlMiniExamScoreInput
): IntlMiniExamScoreResult {
  const rRatio =
    input.readingTotal > 0 ? input.readingCorrect / input.readingTotal : 0;
  const lRatio =
    input.listeningTotal > 0 ? input.listeningCorrect / input.listeningTotal : 0;
  const wRatio = Math.min(1, Math.max(0, input.writingScore));

  const overallRatio = rRatio * 0.35 + lRatio * 0.35 + wRatio * 0.3;
  const accuracyPercent = Math.round(overallRatio * 100);

  let cefrEquivalent: "A2" | "B1" | "B2" | "C1" | "C2" = "A2";
  if (overallRatio >= 0.9) cefrEquivalent = "C2";
  else if (overallRatio >= 0.78) cefrEquivalent = "C1";
  else if (overallRatio >= 0.62) cefrEquivalent = "B2";
  else if (overallRatio >= 0.44) cefrEquivalent = "B1";

  if (input.examType === "IELTS") {
    const rBand = roundHalfBand(4.0 + rRatio * 5.0);
    const lBand = roundHalfBand(4.0 + lRatio * 5.0);
    const wBand = roundHalfBand(4.0 + wRatio * 5.0);
    const overallBand = roundHalfBand((rBand + lBand + wBand) / 3);

    const feedbackSq =
      overallBand >= 7.5
        ? `Rezultat i shkëlqyer IELTS (Band ${overallBand.toFixed(1)}) — lexim, dëgjim dhe shkrim i balancuar në nivelin ${cefrEquivalent}.`
        : overallBand >= 6.0
          ? `Nivel i mirë funksional IELTS (Band ${overallBand.toFixed(1)}) — forco lidhësit akademikë në shkrim dhe shmang gabimet e hollësive.`
          : `Bazë fillestare IELTS (Band ${overallBand.toFixed(1)}) — praktiko fjalorin B1/B2 dhe dëgjimin ditor para provimit zyrtar.`;

    return {
      headlineScore: `Band ${overallBand.toFixed(1)}`,
      cefrEquivalent,
      accuracyPercent,
      readingLabel: `Band ${rBand.toFixed(1)} (${input.readingCorrect}/${input.readingTotal})`,
      listeningLabel: `Band ${lBand.toFixed(1)} (${input.listeningCorrect}/${input.listeningTotal})`,
      writingLabel: `Band ${wBand.toFixed(1)}`,
      feedbackSq,
    };
  }

  const rToefl = Math.round(6 + rRatio * 24);
  const lToefl = Math.round(6 + lRatio * 24);
  const wToefl = Math.round(6 + wRatio * 24);
  const overallScaled = Math.round(24 + overallRatio * 96);

  const feedbackSq =
    overallScaled >= 95
      ? `Rezultat konkurrues TOEFL (${overallScaled}/120) — i fortë për programe universitare në nivelin ${cefrEquivalent}.`
      : overallScaled >= 75
        ? `Nivel i mirë TOEFL (${overallScaled}/120) — vazhdo me leksione akademike dhe shkrim të strukturuar.`
        : `Bazë fillestare TOEFL (${overallScaled}/120) — rrit leximin dhe shënimet gjatë dëgjimit për pikë më të larta.`;

  return {
    headlineScore: `${overallScaled} / 120`,
    cefrEquivalent,
    accuracyPercent,
    readingLabel: `${rToefl}/30 (${input.readingCorrect}/${input.readingTotal})`,
    listeningLabel: `${lToefl}/30 (${input.listeningCorrect}/${input.listeningTotal})`,
    writingLabel: `${wToefl}/30`,
    feedbackSq,
  };
}
