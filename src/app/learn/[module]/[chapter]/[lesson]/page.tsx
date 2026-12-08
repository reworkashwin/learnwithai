import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, Coffee, ExternalLink, Target } from "lucide-react";
import {
  getChapter,
  getLesson,
  getModule,
  isPublished,
  lessonHref,
  neighbours,
  publishedLessons,
  resolveRef,
  term,
} from "@/lib/curriculum";
import { LAYERS } from "@/lib/curriculum/schema";
import { renderMdx } from "@/lib/mdx/render";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { DepthSelector } from "@/components/lessons/DepthSelector";
import { BookmarkButton, CompleteButton, LessonTracker, TableOfContents } from "@/components/lessons/LessonChrome";
import { LessonNotesAside, LessonNotesInline, LessonNotesSurface } from "@/components/lessons/LessonNotes";
import { PrereqChips } from "@/components/lessons/PrereqChips";
import { ModuleProgress } from "@/components/progress/ModuleProgress";
import { Eyebrow, StatusBadge } from "@/components/ui/primitives";
import { moduleLessons } from "@/lib/curriculum";

export const dynamicParams = false;
export const generateStaticParams = () =>
  publishedLessons().map((l) => ({ module: l.moduleSlug, chapter: l.chapterSlug, lesson: l.slug }));

type Params = { params: Promise<{ module: string; chapter: string; lesson: string }> };

const load = async (params: Params["params"]) => {
  const p = await params;
  const lesson = getLesson(`${p.module}/${p.chapter}/${p.lesson}`);
  if (!lesson || !isPublished(lesson.status)) return null;
  const m = getModule(p.module)!;
  const c = getChapter(m, p.chapter)!;
  return { lesson, m, c };
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const d = await load(params);
  return d ? { title: d.lesson.title, description: d.lesson.objectives?.[0] ?? d.m.why } : {};
}

export default async function LessonPage({ params }: Params) {
  const d = await load(params);
  if (!d) notFound();
  const { lesson, m, c } = d;

  const source = fs.readFileSync(path.join(process.cwd(), "content/lessons", `${lesson.path}.mdx`), "utf8");
  const content = await renderMdx(source);
  const { prev, next } = neighbours(lesson.path);
  const prereqs = (lesson.prerequisites ?? []).map((p) => {
    const r = resolveRef(p)!;
    return { path: p, title: r.title, href: r.href };
  });
  const related = (lesson.related ?? []).map((r) => resolveRef(r)).filter((r) => !!r);
  const keyTerms = (lesson.introducesTerms ?? []).map((t) => term(t)).filter((t) => !!t);
  const modulePublished = moduleLessons(m).filter((l) => isPublished(l.status)).map((l) => l.path);

  return (
    <div className="flex">
      <LessonTracker path={lesson.path} />
      <LessonNotesSurface lessonPath={lesson.path} />
      <main className="min-w-0 flex-1 px-4 pb-24 pt-8 sm:px-8 xl:px-12">
        <article id="lesson-article" className="mx-auto max-w-[860px]">
          <Breadcrumb
            items={[
              { label: `${m.code} · ${m.shortTitle}`, href: `/learn/${m.slug}/` },
              { label: c.title, href: `/learn/${m.slug}/${c.slug}/` },
              { label: lesson.title },
            ]}
          />

          <header className="mt-6">
            <Eyebrow>
              {m.code} · {c.code} · {lesson.code}
            </Eyebrow>
            <h1 className="mt-2 text-[2.1rem] font-semibold leading-tight tracking-tight sm:text-[2.4rem]">{lesson.title}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-subtle">
              {lesson.estMinutes && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4" /> {lesson.estMinutes} min
                </span>
              )}
              {lesson.javaVersion && (
                <span className="inline-flex items-center gap-1.5">
                  <Coffee className="size-4" /> Java {lesson.javaVersion}
                </span>
              )}
              {lesson.depth && <span className="text-deep">{lesson.depth === "deep-dive" ? "Deep dive" : "Optional"}</span>}
              {lesson.status !== "complete" && <StatusBadge status={lesson.status} />}
            </div>

            {lesson.objectives && (
              <section aria-labelledby="objectives" className="mt-7 rounded-xl border border-border bg-surface p-5">
                <h2 id="objectives" className="flex items-center gap-2 text-sm font-semibold">
                  <Target className="size-4 text-accent" /> By the end of this lesson you can
                </h2>
                <ul className="mt-3 space-y-1.5 text-[15.5px]">
                  {lesson.objectives.map((o) => (
                    <li key={o} className="flex gap-2.5">
                      <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{o}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {prereqs.length > 0 && (
              <section aria-labelledby="prereqs" className="mt-5">
                <h2 id="prereqs" className="mb-2 text-sm font-semibold text-muted">
                  Builds on
                </h2>
                <PrereqChips items={prereqs} />
              </section>
            )}

            <div className="mt-6">
              <DepthSelector />
            </div>

            {lesson.skipLayers && Object.keys(lesson.skipLayers).length > 0 && (
              <details className="mt-3 text-sm text-subtle">
                <summary className="cursor-pointer">Why some layers are not in this lesson</summary>
                <ul className="mt-2 space-y-1 pl-4">
                  {Object.entries(lesson.skipLayers).map(([n, why]) => (
                    <li key={n}>
                      <span className="font-medium text-muted">
                        Layer {n} · {LAYERS[Number(n) as keyof typeof LAYERS]?.name}:
                      </span>{" "}
                      {why}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </header>

          <div id="lesson-prose" className="prose-lesson mt-4">
            {content}
          </div>

          <LessonNotesInline lessonPath={lesson.path} />

          {lesson.sources && lesson.sources.length > 0 && (
            <section aria-labelledby="references" className="mt-14 border-t border-border pt-6">
              <h2 id="references" className="text-sm font-semibold uppercase tracking-[0.08em] text-subtle">
                References
              </h2>
              <ol className="mt-3 space-y-1.5 text-sm">
                {lesson.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 text-muted [overflow-wrap:anywhere] hover:text-accent">
                      {s.label} <ExternalLink className="size-3.5" />
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-border pt-6">
            <CompleteButton path={lesson.path} />
            <BookmarkButton path={lesson.path} title={lesson.title} />
          </div>

          <nav aria-label="Lesson navigation" className="mt-8 grid gap-3 sm:grid-cols-2">
            {prev ? (
              <Link href={lessonHref(prev)} className="group rounded-xl border border-border p-4 hover:border-border-strong">
                <div className="flex items-center gap-1 text-xs text-subtle">
                  <ArrowLeft className="size-3.5" /> Previous
                </div>
                <div className="mt-1 font-medium group-hover:text-accent">{prev.title}</div>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={lessonHref(next)} className="group rounded-xl border border-border p-4 text-right hover:border-border-strong">
                <div className="flex items-center justify-end gap-1 text-xs text-subtle">
                  Next <ArrowRight className="size-3.5" />
                </div>
                <div className="mt-1 font-medium group-hover:text-accent">{next.title}</div>
              </Link>
            )}
          </nav>
        </article>
      </main>

      <aside aria-label="Lesson sidebar" className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-[250px] shrink-0 overflow-y-auto py-8 pr-6 xl:block">
        <TableOfContents headings={lesson.headings} />
        <LessonNotesAside lessonPath={lesson.path} />
        {keyTerms.length > 0 && (
          <div className="mt-8">
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">Key concepts</div>
            <ul className="space-y-1 text-[13px]">
              {keyTerms.map((t) => (
                <li key={t.id}>
                  <Link href={`/glossary/#${t.id}`} className="text-muted hover:text-accent">
                    {t.term}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {related.length > 0 && (
          <div className="mt-8">
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">Connects to</div>
            <ul className="space-y-1 text-[13px]">
              {related.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} className="text-muted hover:text-accent">
                    {r.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-8">
          <div className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">{m.shortTitle}</div>
          <ModuleProgress paths={modulePublished} total={m.lessonCount} compact />
        </div>
      </aside>
    </div>
  );
}
