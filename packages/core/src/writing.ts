export interface WritingIssue {
  code: string;
  match: string;
  suggestionSq: string;
  errorTag?: string;
}

export interface WritingEvalInput {
  text: string;
  minWords: number;
  requiredKeywords?: string[];
}

export interface WritingEvalResult {
  wordCount: number;
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  issues: WritingIssue[];
  strengthsSq: string[];
  summarySq: string;
}

interface WritingRule {
  code: string;
  pattern: RegExp;
  errorTag?: string;
  suggestionSq: string;
}

const ALBANIAN_WRITING_RULES: WritingRule[] = [
  {
    code: "ALB_SUBJECT_DROP",
    pattern: /(?:^|[.!?]\s+)am\s+[a-z]+/i,
    errorTag: "ALB_SUBJECT_DROP",
    suggestionSq:
      "Mos e hiq përemrin 'I' para foljes 'am': shkruaj 'I am ...' në vend të 'Am ...'.",
  },
  {
    code: "ALB_FALSE_FRIEND_AGE",
    pattern: /\b(?:i|he|she|we|they)\s+(?:have|has)\s+\d+\s+years?\b/i,
    errorTag: "ALB_FALSE_FRIEND",
    suggestionSq:
      "Mosha në anglisht thuhet me 'to be' ('I am 25 years old'), jo me 'have'.",
  },
  {
    code: "ALB_UNCOUNTABLE",
    pattern: /\b(?:a\s+bread|waters|informations|luggages|an?\s+information)\b/i,
    errorTag: "ALB_UNCOUNTABLE",
    suggestionSq:
      "Fjalët 'bread', 'water', 'information' dhe 'luggage' janë të panumërueshme — përdor 'some ...' pa '-s'.",
  },
  {
    code: "ALB_DOUBLE_NEGATION",
    pattern: /\b(?:don't|doesn't|didn't|can't)\b[^.!?]*\b(?:nothing|nobody|nowhere|never)\b/i,
    errorTag: "ALB_DOUBLE_NEGATION",
    suggestionSq:
      "Shmang mohimin e dyfishtë: pas 'don't / doesn't / can't' përdor 'anything / anyone / anywhere', jo 'nothing / never'.",
  },
  {
    code: "ALB_SAY_TELL",
    pattern: /\bsay\s+(?:me|him|her|us|them)\b/i,
    errorTag: "ALB_SAY_TELL",
    suggestionSq:
      "Kur vjen direkt personi pas foljes, përdor 'tell' ('tell me'), jo 'say' ('say me').",
  },
  {
    code: "ALB_PREPOSITION_DAY",
    pattern: /\bin\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    errorTag: "ALB_PREPOSITION",
    suggestionSq:
      "Ditët e javës marrin gjithmonë parafjalën 'on' ('on Monday'), jo 'in'.",
  },
  {
    code: "ALB_CAN_TO",
    pattern: /\bcan\s+to\s+[a-z]+\b/i,
    errorTag: "ALB_WORD_ORDER",
    suggestionSq:
      "Pas 'can' folja vjen direkt pa 'to' ('I can speak'), jo 'I can to speak'.",
  },
  {
    code: "CAPITAL_I",
    pattern: /(?:^|\s)i(?:\s|'m|'ve|'ll|'d)/,
    suggestionSq:
      "Përemri 'I' (unë) në anglisht shkruhet GJITHMONË me shkronjë të madhe.",
  },
];

export function evaluateWritingSubmission(
  input: WritingEvalInput
): WritingEvalResult {
  const trimmed = input.text.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  const lowerText = trimmed.toLowerCase();
  const keywords = input.requiredKeywords ?? [];
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of keywords) {
    const escaped = kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`\\b${escaped}\\b`, "i");
    if (re.test(lowerText)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const issues: WritingIssue[] = [];
  for (const rule of ALBANIAN_WRITING_RULES) {
    const match = trimmed.match(rule.pattern);
    if (match) {
      issues.push({
        code: rule.code,
        match: match[0].trim(),
        suggestionSq: rule.suggestionSq,
        errorTag: rule.errorTag,
      });
    }
  }

  const targetWords = Math.max(1, input.minWords);
  const lengthRatio = Math.min(1, wordCount / targetWords);
  const lengthScore = lengthRatio * 0.35;

  const keywordRatio =
    keywords.length > 0 ? matchedKeywords.length / keywords.length : 1;
  const keywordScore = keywordRatio * 0.35;

  const grammarScore =
    wordCount === 0 ? 0 : Math.max(0, 0.3 - issues.length * 0.1);

  const score =
    wordCount === 0
      ? 0
      : Math.min(1, Number((lengthScore + keywordScore + grammarScore).toFixed(2)));

  const strengthsSq: string[] = [];
  if (wordCount >= input.minWords) {
    strengthsSq.push(`Gjatësia e tekstit është shumë e mirë (${wordCount} fjalë).`);
  }
  if (keywords.length > 0 && matchedKeywords.length === keywords.length) {
    strengthsSq.push("I përdore të gjitha fjalët kyçe të kërkuara.");
  } else if (matchedKeywords.length > 0) {
    strengthsSq.push(
      `Përdore ${matchedKeywords.length}/${keywords.length} fjalë kyçe.`
    );
  }
  if (wordCount > 0 && issues.length === 0) {
    strengthsSq.push("Nuk u gjet asnjë gabim tipik i shqipfolësve!");
  }

  let summarySq: string;
  if (wordCount === 0) {
    summarySq = "Shkruaj disa fjali në anglisht para se ta kontrollosh.";
  } else if (score >= 0.85 && issues.length === 0) {
    summarySq = "Shkëlqyeshëm! Teksti yt është i qartë, i plotë dhe i saktë.";
  } else if (score >= 0.6) {
    summarySq =
      "Punë e mirë! Rregullo sugjerimet më poshtë për një rezultat perfekt.";
  } else {
    summarySq =
      "Fillim i mirë — shto edhe pak fjalë dhe përfshi fjalët kyçe të munguara.";
  }

  return {
    wordCount,
    score,
    matchedKeywords,
    missingKeywords,
    issues,
    strengthsSq,
    summarySq,
  };
}
