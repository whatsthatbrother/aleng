export function normalizeAnswer(input: string): string {
  return input
    .trim()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/[.,!?;:]+$/g, "")
    .trim()
    .toLowerCase();
}

export function foldAlbanianDiacritics(input: string): string {
  return normalizeAnswer(input).replace(/ë/g, "e").replace(/ç/g, "c");
}

const CONTRACTION_RULES: Array<[RegExp, string, boolean]> = [
  [/\bi'm\b/g, "i am", false],
  [/\bim\b/g, "i am", true],
  [/\byou're\b/g, "you are", false],
  [/\byoure\b/g, "you are", true],
  [/\bhe's\b/g, "he is", false],
  [/\bshe's\b/g, "she is", false],
  [/\bit's\b/g, "it is", false],
  [/\bwe're\b/g, "we are", false],
  [/\bthey're\b/g, "they are", false],
  [/\bdon't\b/g, "do not", false],
  [/\bdont\b/g, "do not", true],
  [/\bdoesn't\b/g, "does not", false],
  [/\bdoesnt\b/g, "does not", true],
  [/\bdidn't\b/g, "did not", false],
  [/\bdidnt\b/g, "did not", true],
  [/\bcan't\b/g, "can not", false],
  [/\bcant\b/g, "can not", true],
  [/\bcannot\b/g, "can not", false],
  [/\bwon't\b/g, "will not", false],
  [/\bwont\b/g, "will not", true],
  [/\bisn't\b/g, "is not", false],
  [/\bisnt\b/g, "is not", true],
  [/\baren't\b/g, "are not", false],
  [/\barent\b/g, "are not", true],
  [/\bwasn't\b/g, "was not", false],
  [/\bwasnt\b/g, "was not", true],
  [/\bweren't\b/g, "were not", false],
  [/\bwerent\b/g, "were not", true],
  [/\bhaven't\b/g, "have not", false],
  [/\bhavent\b/g, "have not", true],
  [/\bhasn't\b/g, "has not", false],
  [/\bhasnt\b/g, "has not", true],
  [/\bi've\b/g, "i have", false],
  [/\bive\b/g, "i have", true],
  [/\bi'll\b/g, "i will", false],
  [/\bill\b/g, "i will", true],
  [/\blet's\b/g, "let us", false],
  [/\blets\b/g, "let us", true],
  [/\bthat's\b/g, "that is", false],
  [/\bthats\b/g, "that is", true],
  [/\bwhat's\b/g, "what is", false],
  [/\bwhats\b/g, "what is", true],
  [/\bthere's\b/g, "there is", false],
  [/\btheres\b/g, "there is", true],
  [/\bhow's\b/g, "how is", false],
  [/\bhows\b/g, "how is", true],
];

export function expandEnglishContractions(input: string): string {
  let out = normalizeAnswer(input);
  for (const [pattern, replacement] of CONTRACTION_RULES) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function hasDroppedContractionApostrophe(normalizedInput: string): boolean {
  return CONTRACTION_RULES.some(
    ([pattern, , isDropped]) => isDropped && new RegExp(pattern.source).test(normalizedInput)
  );
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j += 1) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j]! + 1,
        curr[j - 1]! + 1,
        prev[j - 1]! + cost
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j]!;
    }
  }

  return prev[b.length]!;
}
