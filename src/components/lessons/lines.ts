/** "3,5-7" → Set {3,5,6,7} (client-safe copy of lib/mdx/highlight parseLines). */
export function parseLinesClient(spec?: string): Set<number> {
  const out = new Set<number>();
  for (const part of (spec ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
    const [a, b] = part.split("-").map(Number);
    if (a === undefined || Number.isNaN(a)) continue;
    for (let i = a; i <= (b ?? a); i++) out.add(i);
  }
  return out;
}
