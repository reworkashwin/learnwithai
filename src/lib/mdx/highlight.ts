import { createHighlighter, type Highlighter } from "shiki";

const LANGS = ["java", "bash", "shell", "xml", "yaml", "json", "sql", "properties", "http", "text", "kotlin", "diff"] as const;

let highlighter: Promise<Highlighter> | null = null;
const getHighlighter = () =>
  (highlighter ??= createHighlighter({ themes: ["github-light", "github-dark-dimmed"], langs: [...LANGS] }));

/** "3,5-7" → Set {3,5,6,7} */
export function parseLines(spec?: string): Set<number> {
  const out = new Set<number>();
  for (const part of (spec ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
    const [a, b] = part.split("-").map(Number);
    if (a === undefined || Number.isNaN(a)) continue;
    for (let i = a; i <= (b ?? a); i++) out.add(i);
  }
  return out;
}

export async function highlight(code: string, lang = "java", highlightLines?: string, realLineNumbers?: number[]) {
  const hl = await getHighlighter();
  const marked = parseLines(highlightLines);
  const language = (LANGS as readonly string[]).includes(lang) ? lang : "text";
  return hl.codeToHtml(code.replace(/\n$/, ""), {
    lang: language,
    themes: { light: "github-light", dark: "github-dark-dimmed" },
    defaultColor: false,
    transformers: [
      {
        line(node, line) {
          node.properties["data-line"] = line;
          const real = realLineNumbers?.[line - 1];
          if (realLineNumbers) node.properties["data-ln"] = real === undefined || real < 0 ? "" : real;
          // With real line numbers, highlights refer to the real numbers.
          if (marked.has(realLineNumbers ? (real ?? -1) : line)) this.addClassToHast(node, "hl");
        },
      },
    ],
  });
}
