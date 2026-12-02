import { Binary, CheckCircle2 } from "lucide-react";
import { readExample } from "@/lib/mdx/examples";
import { highlight } from "@/lib/mdx/highlight";

/**
 * Real `javap -c -l -p` output for one method, captured by `npm run examples:verify`
 * from an example marked `// @javap`. Never hand-written.
 */
export async function Bytecode({
  src,
  cls,
  method,
  section,
  highlight: hl,
  title,
}: {
  src: string;
  /** Binary class name, e.g. "StackVsHeap" or "StackVsHeap$Book". Defaults to the file's class. */
  cls?: string;
  /** A substring of the method (or field) header line in javap output, e.g. "void main(" */
  method?: string;
  /** Instead of a method: "header" (class header), "constant-pool", "bootstrap-methods" or "nest" (NestHost/NestMembers) (javap -v only). */
  section?: Section;
  highlight?: string;
  title?: string;
}) {
  const { snapshot, fileName, javapFlags } = readExample(src);
  const className = cls ?? fileName.replace(/\.java$/, "");
  const text = snapshot?.javap?.[className];
  if (!text) throw new Error(`<Bytecode>: no javap snapshot for ${className} in ${src}. Add // @javap and run examples:verify.`);
  const block = section ? extractSection(text, section) : method ? extractMethod(text, method) : null;
  if (!block) throw new Error(`<Bytecode>: ${section ?? `method "${method}"`} not found in javap output of ${className}`);
  const html = await highlight(block, "text", hl);

  return (
    <figure className="wide overflow-hidden rounded-xl border border-border bg-surface">
      <figcaption className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-2/60 px-3 py-1.5 text-xs">
        <Binary className="size-3.5 text-deep" aria-hidden />
        <span className="font-mono text-muted">{title ?? `javap ${javapFlags} ${className}`}</span>
        <span className="ml-auto inline-flex items-center gap-1 text-tip">
          <CheckCircle2 className="size-3.5" /> Real javap output · JDK {snapshot!.javaVersion}
        </span>
      </figcaption>
      {/* No gutter numbers: bytecode offsets are the meaningful numbers here. */}
      <div className="code-frame" dangerouslySetInnerHTML={{ __html: html }} />
    </figure>
  );
}

type Section = "header" | "constant-pool" | "bootstrap-methods" | "nest";

function extractSection(javap: string, section: Section) {
  const lines = javap.split("\n");
  if (section === "nest") {
    // The class-level NestHost / NestMembers attributes (JVMS §4.7.28, §4.7.29) after the closing "}".
    const out: string[] = [];
    for (let i = lines.indexOf("}") + 1; i > 0 && i < lines.length; i++) {
      if (!/^(NestHost|NestMembers):/.test(lines[i]!)) continue;
      out.push(lines[i]!);
      while (i + 1 < lines.length && /^\s/.test(lines[i + 1]!)) out.push(lines[++i]!);
    }
    return out.length ? out.join("\n") : null;
  }
  if (section === "bootstrap-methods") {
    // The class-level attribute after the closing "}": runs until the next unindented line.
    const bsm = lines.findIndex((l) => l === "BootstrapMethods:");
    if (bsm < 0) return null;
    const end = lines.findIndex((l, i) => i > bsm && /^\S/.test(l));
    return lines.slice(bsm, end < 0 ? undefined : end).join("\n").trimEnd();
  }
  const cp = lines.findIndex((l) => l.trim() === "Constant pool:");
  const body = lines.findIndex((l) => l.trim() === "{");
  if (section === "header") return lines.slice(0, cp >= 0 ? cp : body).filter((l) => !/Compiled from/.test(l)).join("\n").trimEnd();
  if (cp < 0) return null;
  return lines.slice(cp, body).join("\n").trimEnd();
}

function extractMethod(javap: string, method: string) {
  const lines = javap.split("\n");
  const start = lines.findIndex((l) => /^ {2}[^\s#]/.test(l) && l.includes(method));
  if (start < 0) return null;
  const out: string[] = [];
  for (let i = start; i < lines.length; i++) {
    const l = lines[i]!;
    if (i > start && (l.trim() === "" || /^ {2}\S/.test(l) || l === "}")) break;
    out.push(l.replace(/^ {2}/, ""));
  }
  return out.join("\n");
}
