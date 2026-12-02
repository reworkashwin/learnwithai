import { isValidElement } from "react";
import { highlight } from "@/lib/mdx/highlight";
import { CopyButton } from "./CopyButton";
import { CheckCircle2, Shuffle } from "lucide-react";
import { readExample } from "@/lib/mdx/examples";
import { cn } from "@/lib/utils";

export function CodeFrame({
  label,
  badge,
  code,
  html,
  numbers = true,
  className,
  children,
}: {
  label: string;
  badge?: React.ReactNode;
  code: string;
  html: string;
  numbers?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <figure className={cn("wide overflow-hidden rounded-xl border border-border bg-surface", className)}>
      <figcaption className="flex items-center gap-2 border-b border-border bg-surface-2/60 px-3 py-1.5">
        <span className="font-mono text-xs text-muted">{label}</span>
        {badge}
        <span className="ml-auto">
          <CopyButton text={code} />
        </span>
      </figcaption>
      <div className="code-frame" data-numbers={numbers ? "" : undefined} dangerouslySetInnerHTML={{ __html: html }} />
      {children}
    </figure>
  );
}

/** Markdown fenced code blocks (```java). Snippets only: they never show output. */
export async function Pre(props: React.ComponentProps<"pre">) {
  const child = props.children;
  if (!isValidElement<{ className?: string; children?: string }>(child)) return <pre {...props} />;
  const lang = child.props.className?.replace("language-", "") ?? "text";
  const code = String(child.props.children ?? "");
  const html = await highlight(code, lang);
  return <CodeFrame label={lang === "text" ? "text" : `${lang} · snippet`} code={code} html={html} numbers={code.split("\n").length > 3} />;
}

/**
 * A real, runnable example from examples/. With `output`, shows the verified
 * output snapshot produced by `npm run examples:verify`.
 */
export async function CodeExample({
  src,
  output,
  highlight: hl,
  title,
}: {
  src: string;
  output?: boolean;
  highlight?: string;
  title?: string;
}) {
  const { code, snapshot, fileName } = readExample(src);
  const html = await highlight(code, "java", hl);
  return (
    <CodeFrame
      label={title ?? fileName}
      code={code}
      html={html}
      badge={<span className="rounded bg-accent-soft px-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-accent">Runnable</span>}
    >
      {output && snapshot && <OutputPanel snapshot={snapshot} />}
    </CodeFrame>
  );
}

export function OutputPanel({ snapshot }: { snapshot: NonNullable<ReturnType<typeof readExample>["snapshot"]> }) {
  const text = (snapshot.stdout + (snapshot.stderr ? snapshot.stderr : "")).replace(/\n$/, "");
  return (
    <div className="border-t border-border">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-2.5 text-xs">
        <span className="font-semibold text-muted">{snapshot.nondeterministic ? "One possible output" : "Output"}</span>
        <span className="inline-flex items-center gap-1 text-tip" title={`Verified ${snapshot.verifiedAt}`}>
          <CheckCircle2 className="size-3.5" /> Verified: real run on JDK {snapshot.javaVersion}
        </span>
        <code className="whitespace-pre-wrap font-mono text-subtle">$ {snapshot.command}</code>
      </div>
      <pre className="overflow-x-auto px-4 pb-3 pt-2 font-mono text-[13.5px] leading-relaxed">{text}</pre>
      {snapshot.nondeterministic && (
        <p className="flex items-start gap-1.5 px-4 pb-3 text-xs text-muted">
          <Shuffle className="mt-0.5 size-3.5 shrink-0" /> {snapshot.nondeterministicReason ?? "Output may differ between runs."}
        </p>
      )}
    </div>
  );
}
