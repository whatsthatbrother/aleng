export function normalizeAnswer(input: string): string {
  return input
    .trim()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/[.,!?;:]+$/g, "")
    .trim()
    .toLowerCase();
}
