import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getModule, isPublished, lessonsOf, modules, moduleLessons } from "@/lib/curriculum";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { ModuleProgress } from "@/components/progress/ModuleProgress";
import { Eyebrow, StatusBadge } from "@/components/ui/primitives";

export const dynamicParams = false;
export const generateStaticParams = () => modules.map((m) => ({ module: m.slug }));

type Params = { params: Promise<{ module: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const m = getModule((await params).module);
  return { title: m ? `${m.code} · ${m.shortTitle}` : "Module" };
}

export default async function ModulePage({ params }: Params) {
  const m = getModule((await params).module);
  if (!m) notFound();
  const all = moduleLessons(m);
  const published = all.filter((l) => isPublished(l.status));
  const idx = modules.findIndex((x) => x.slug === m.slug);
  const next = modules[idx + 1];

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
      <Breadcrumb items={[{ label: "Roadmap", href: "/roadmap/" }, { label: `${m.code} · ${m.shortTitle}` }]} />
      <header className="mt-6">
        <Eyebrow>Module {m.code.replace("M", "")}</Eyebrow>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">{m.title}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{m.why}</p>
        {m.requires && (
          <p className="mt-3 text-sm text-subtle">
            <span className="font-medium text-muted">Builds on:</span> {m.requires}
          </p>
        )}
        <div className="mt-6 max-w-md">
          <ModuleProgress paths={published.map((l) => l.path)} total={all.length} />
        </div>
        {published[0] && (
          <Link
            href={`/learn/${published[0].path}/`}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-fg hover:opacity-90"
          >
            Start with “{published[0].title}” <ArrowRight className="size-4" />
          </Link>
        )}
      </header>

      <section className="mt-12" aria-labelledby="chapters">
        <h2 id="chapters" className="text-xl font-semibold">
          {m.chapters.length} chapters · {all.length} lessons
        </h2>
        <ol className="mt-5 space-y-3">
          {m.chapters.map((c) => {
            const ls = lessonsOf(c);
            const pub = ls.filter((l) => isPublished(l.status)).length;
            return (
              <li key={c.slug}>
                <Link
                  href={`/learn/${m.slug}/${c.slug}/`}
                  className="group block rounded-xl border border-border bg-surface p-5 transition-colors hover:border-border-strong"
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-semibold">
                      <span className="mr-2 text-subtle">{c.code.replace("C", "")}.</span>
                      {c.title}
                    </h3>
                    <span className="shrink-0 text-xs text-subtle">
                      {pub > 0 ? `${pub}/${ls.length} available` : `${ls.length} lessons planned`}
                    </span>
                  </div>
                  <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted">
                    {ls.map((l) => (
                      <li key={l.slug} className="flex items-center gap-1.5">
                        <span className={isPublished(l.status) ? "text-fg" : ""}>{l.title}</span>
                        {isPublished(l.status) && l.status !== "complete" && <StatusBadge status={l.status} />}
                      </li>
                    ))}
                  </ul>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {next && (
        <div className="mt-12 border-t border-border pt-6 text-sm text-muted">
          Next module:{" "}
          <Link href={`/learn/${next.slug}/`} className="font-medium text-accent">
            {next.code} · {next.shortTitle}
          </Link>
        </div>
      )}
    </main>
  );
}
