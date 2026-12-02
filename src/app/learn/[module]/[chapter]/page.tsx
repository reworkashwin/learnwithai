import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Eye, Clock } from "lucide-react";
import { getChapter, getModule, isPublished, lessonsOf, modules, resolveRef } from "@/lib/curriculum";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { Eyebrow, StatusBadge } from "@/components/ui/primitives";

export const dynamicParams = false;
export const generateStaticParams = () =>
  modules.flatMap((m) => m.chapters.map((c) => ({ module: m.slug, chapter: c.slug })));

type Params = { params: Promise<{ module: string; chapter: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await params;
  const m = getModule(p.module);
  const c = m && getChapter(m, p.chapter);
  return { title: c ? `${c.title} — ${m!.shortTitle}` : "Chapter" };
}

export default async function ChapterPage({ params }: Params) {
  const p = await params;
  const m = getModule(p.module);
  const c = m && getChapter(m, p.chapter);
  if (!m || !c) notFound();
  const ls = lessonsOf(c);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
      <Breadcrumb
        items={[
          { label: "Roadmap", href: "/roadmap/" },
          { label: `${m.code} · ${m.shortTitle}`, href: `/learn/${m.slug}/` },
          { label: c.title },
        ]}
      />
      <header className="mt-6">
        <Eyebrow>
          {m.code} · Chapter {c.code.replace("C", "")}
        </Eyebrow>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{c.title}</h1>
        {c.summary && <p className="mt-4 text-lg text-muted">{c.summary}</p>}
      </header>

      <ol className="mt-10 space-y-4">
        {ls.map((l) => {
          const pub = isPublished(l.status);
          return (
            <li
              key={l.slug}
              id={l.slug}
              className="scroll-mt-24 rounded-xl border border-border bg-surface p-5 target:border-accent target:ring-2 target:ring-accent/20"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-subtle">{l.code}</span>
                <h2 className="text-lg font-semibold leading-snug">{l.title}</h2>
                {l.depth && (
                  <span className="rounded-md bg-surface-2 px-1.5 py-px text-[11px] font-medium text-deep">
                    {l.depth === "deep-dive" ? "Deep dive" : "Optional"}
                  </span>
                )}
                <StatusBadge status={l.status} className="ml-auto" />
              </div>
              {l.outline && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-[15px] text-muted marker:text-border-strong">
                  {l.outline.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              )}
              {(l.prerequisites?.length || l.visualizations?.length) && (
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-subtle">
                  {l.prerequisites?.map((pre) => {
                    const r = resolveRef(pre);
                    return r ? (
                      <Link key={pre} href={r.href} className="hover:text-fg">
                        Builds on: {r.title}
                      </Link>
                    ) : null;
                  })}
                  {l.visualizations?.map((v) => (
                    <span key={v} className="inline-flex items-center gap-1">
                      <Eye className="size-3.5" /> Interactive: {v}
                    </span>
                  ))}
                </div>
              )}
              {pub ? (
                <Link
                  href={`/learn/${l.path}/`}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
                >
                  Open lesson {l.estMinutes && <span className="inline-flex items-center gap-1 font-normal text-subtle"><Clock className="size-3.5" />{l.estMinutes} min</span>}
                  <ArrowRight className="size-4" />
                </Link>
              ) : (
                <p className="mt-3 text-xs text-subtle">
                  This lesson is planned. Only its outline is shown until it meets the quality bar.
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </main>
  );
}
