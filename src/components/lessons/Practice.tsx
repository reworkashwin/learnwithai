import Link from "next/link";
import { MessagesSquare, Dumbbell, Footprints, ListChecks, ArrowUpRight, ChevronRight } from "lucide-react";
import { resolveRef } from "@/lib/curriculum";
import { highlight } from "@/lib/mdx/highlight";

const details =
  "group rounded-lg border border-border bg-surface [&[open]>summary_.chev]:rotate-90";
const summary = "flex cursor-pointer list-none items-start gap-2 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden";

export function InterviewQuestion({
  q,
  level = "Mid",
  followUp,
  children,
}: {
  q: string;
  level?: "Junior" | "Mid" | "Senior";
  followUp?: string;
  children: React.ReactNode;
}) {
  return (
    <details className={details}>
      <summary className={summary}>
        <MessagesSquare className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
        <span className="flex-1">{q}</span>
        <span className="rounded bg-surface-2 px-1.5 text-[11px] font-normal text-subtle">{level}</span>
        <ChevronRight className="chev mt-0.5 size-4 shrink-0 text-subtle transition-transform" aria-hidden />
      </summary>
      <div className="layer-body border-t border-border px-4 pb-4 pt-3 text-[15.5px]">
        <div className="text-xs font-semibold uppercase tracking-wide text-subtle">Model answer</div>
        {children}
        {followUp && (
          <p className="!mt-3 text-sm text-muted">
            <span className="font-semibold text-fg">Likely follow-up: </span>
            {followUp}
          </p>
        )}
      </div>
    </details>
  );
}

export function Exercise({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="wide rounded-xl border border-border bg-surface p-5">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-tip">
        <Dumbbell className="size-4" aria-hidden /> Exercise
      </div>
      <div className="mb-3 text-lg font-semibold">{title}</div>
      <div className="layer-body text-[15.5px]">{children}</div>
    </div>
  );
}

export function Hint({ n, children }: { n?: number; children: React.ReactNode }) {
  return (
    <details className={details}>
      <summary className={summary}>
        <ChevronRight className="chev mt-0.5 size-4 shrink-0 text-subtle transition-transform" aria-hidden />
        <span className="text-sm">Hint{n ? ` ${n}` : ""}</span>
      </summary>
      <div className="layer-body px-4 pb-3 text-[15px]">{children}</div>
    </details>
  );
}

export function Solution({ children }: { children: React.ReactNode }) {
  return (
    <details className={details}>
      <summary className={summary}>
        <ChevronRight className="chev mt-0.5 size-4 shrink-0 text-subtle transition-transform" aria-hidden />
        <span className="text-sm">Show solution</span>
      </summary>
      <div className="layer-body px-4 pb-4 text-[15px]">{children}</div>
    </details>
  );
}

/** The Ultimate Test (CONTENT_GUIDELINES §1.5). */
export async function TraceThisLine({ code, children }: { code: string; children: React.ReactNode }) {
  const html = await highlight(code, "java");
  return (
    <div className="wide rounded-xl border-2 border-accent/30 bg-surface p-5">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-accent">
        <Footprints className="size-4" aria-hidden /> The ultimate test: trace this line
      </div>
      <p className="text-[15.5px]">
        In your own words, explain everything that happens from the moment this line starts running until it completes.
        Go through the layers: what the developer sees, what the code does, and what the JVM does. Then compare.
      </p>
      <div className="code-frame my-3 rounded-lg border border-border" dangerouslySetInnerHTML={{ __html: html }} />
      <details className={details}>
        <summary className={summary}>
          <ChevronRight className="chev mt-0.5 size-4 shrink-0 text-subtle transition-transform" aria-hidden />
          <span className="text-sm">Compare with the model answer</span>
        </summary>
        <div className="layer-body border-t border-border px-4 pb-4 pt-3 text-[15.5px]">{children}</div>
      </details>
    </div>
  );
}

export function Summary({ children }: { children: React.ReactNode }) {
  return (
    <div className="wide rounded-xl border border-border bg-surface-2/60 p-5">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
        <ListChecks className="size-4" aria-hidden /> Key takeaways
      </div>
      <div className="layer-body text-[15.5px]">{children}</div>
    </div>
  );
}

export function Steps({ children }: { children: React.ReactNode }) {
  return <ol className="steps relative space-y-4 border-l-2 border-border pl-6 [counter-reset:step]">{children}</ol>;
}

export function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="relative list-none [counter-increment:step] before:absolute before:-left-[37px] before:flex before:size-6 before:items-center before:justify-center before:rounded-full before:border-2 before:border-accent before:bg-bg before:text-xs before:font-semibold before:text-accent before:content-[counter(step)]">
      <div className="font-semibold [overflow-wrap:anywhere]">{title}</div>
      <div className="layer-body mt-1 text-[15.5px]">{children}</div>
    </li>
  );
}

export function LessonLink({ to, children }: { to: string; children?: React.ReactNode }) {
  const r = resolveRef(to);
  if (!r) throw new Error(`<LessonLink to="${to}"> does not resolve`);
  return (
    <Link href={r.href} className="no-prose font-medium text-accent underline decoration-accent/30 underline-offset-[3px] hover:decoration-accent">
      {children ?? r.title}
    </Link>
  );
}

/** Forward reference when a layer needs a concept taught later (CONTENT_GUIDELINES §1.2). */
export function Preview({ to, children }: { to: string; children: React.ReactNode }) {
  const r = resolveRef(to);
  if (!r) throw new Error(`<Preview to="${to}"> does not resolve`);
  return (
    <aside className="rounded-lg border border-dashed border-border-strong px-4 py-3 text-[15px]">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-subtle">Preview · taught fully later</div>
      <div className="layer-body">{children}</div>
      <Link href={r.href} className="no-prose mt-2 inline-flex items-center gap-1 text-sm font-medium text-accent">
        {r.title} <ArrowUpRight className="size-3.5" />
      </Link>
    </aside>
  );
}

export function Figure({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="wide">
      {children}
      <figcaption className="mt-2 text-sm text-muted">{caption}</figcaption>
    </figure>
  );
}
