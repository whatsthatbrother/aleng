export function getBasePath(): string {
  const raw = process.env.NEXT_PUBLIC_BASE_PATH;
  if (raw === "/" || raw === "") return "";
  if (raw) return raw;
  return process.env.VERCEL ? "" : "/aleng";
}
