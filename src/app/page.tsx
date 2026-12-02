import Link from "next/link";
import { ArrowRight, Eye, Layers, ShieldCheck, Workflow } from "lucide-react";
import { EVOLUTION_STAGES, modules, moduleLessons, isPublished, publishedLessons } from "@/lib/curriculum";
import { LAYERS } from "@/lib/curriculum/schema";
import { ResumeCard } from "@/components/progress/ResumeCard";
import { ModuleProgress } from "@/components/progress/ModuleProgress";
import { Logo } from "@/components/layout/Logo";
import { layerTone } from "@/components/lessons/layer-tone";

export default function Home() {
  const total = modules.reduce((n, m) => n + m.lessonCount, 0);
  const published = publishedLessons();
  const first = published[0];

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-8">
      {/* Hero */}
      <section className="grid items-center gap-10 py-14 md:grid-cols-[1.2fr_1fr] md:py-20">
        <div>
          <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Beyond Java.
            <span className="block text-muted">Understand what’s happening under the hood.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            From your first object to JVM internals, Spring Boot and distributed systems. Every concept is peeled layer by
            layer, from the problem it solves down to what the JVM actually does.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {first && (
              <Link
                href={`/learn/${first.path}/`}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-fg hover:opacity-90"
              >
                Start learning <ArrowRight className="size-4" />
              </Link>
            )}
            <Link href="/roadmap/" className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-surface-2">
              See the full roadmap
            </Link>
          </div>
          <p className="mt-5 text-sm text-subtle">
            {modules.length} modules · {total} lessons planned · {published.length} available now. Lessons are published
            only when they meet the quality bar.
          </p>
        </div>
        <OnionDiagram />
      </section>

      <ResumeCard titles={Object.fromEntries(published.map((l) => [l.path, l.title]))} />

      {/* What's different */}
      <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Layers, title: "Ten layers deep", text: "Problem → developer view → internals → execution → JVM → real-world engineering." },
          { icon: Eye, title: "Step through it", text: "Move through execution one step at a time and inspect the stack, the heap and the internal state." },
          { icon: ShieldCheck, title: "Honest and verified", text: "Program outputs come from real JDK runs. Every claim is labeled as spec, HotSpot, or a teaching model." },
          { icon: Workflow, title: "One connected story", text: "One app, Bookshelf, evolves from plain Java to Servlets, Spring, Boot and microservices." },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-xl border border-border bg-surface p-5">
            <Icon className="size-5 text-accent" />
            <h2 className="mt-3 font-semibold">{title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
          </div>
        ))}
      </section>

      {/* Journey */}
      <section className="mt-20" aria-labelledby="journey">
        <h2 id="journey" className="text-2xl font-semibold tracking-tight">
          The journey
        </h2>
        <p className="mt-2 text-muted">Each stage exists because of the pain in the one before it.</p>
        <ol className="mt-8 space-y-8">
          {EVOLUTION_STAGES.map((s) => {
            const ms = modules.filter((m) => m.evolutionStage === s.stage);
            if (!ms.length) return null;
            return (
              <li key={s.stage} className="grid gap-4 md:grid-cols-[220px_1fr]">
                <div>
                  <div className="font-mono text-xs text-subtle">Stage {s.stage}</div>
                  <div className="font-semibold">{s.title}</div>
                  <div className="text-sm text-muted">{s.detail}</div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {ms.map((m) => {
                    const pub = moduleLessons(m).filter((l) => isPublished(l.status)).map((l) => l.path);
                    return (
                      <Link
                        key={m.slug}
                        href={`/learn/${m.slug}/`}
                        className="group rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs text-subtle">{m.code}</span>
                          <span className="text-xs text-subtle">{m.lessonCount} lessons</span>
                        </div>
                        <div className="mt-1 font-semibold group-hover:text-accent">{m.shortTitle}</div>
                        <p className="mt-1 line-clamp-2 text-sm text-muted">{m.why}</p>
                        <div className="mt-3">
                          {pub.length ? (
                            <ModuleProgress paths={pub} total={m.lessonCount} compact />
                          ) : (
                            <span className="text-[11px] text-subtle">Planned</span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
}

function OnionDiagram() {
  const layers = Object.entries(LAYERS) as [string, (typeof LAYERS)[keyof typeof LAYERS]][];
  return (
    <figure className="rounded-2xl border border-border bg-surface p-6">
      <div className="flex items-center gap-3">
        <Logo className="size-8" />
        <div>
          <div className="text-sm font-semibold">The Onion Learning Method</div>
          <div className="text-xs text-subtle">Every lesson, from the outside in</div>
        </div>
      </div>
      <ol className="mt-5 space-y-1.5">
        {layers.map(([n, l]) => (
          <li key={n} className="flex items-center gap-3 text-sm" style={{ paddingLeft: `${Math.min(Number(n), 11 - Number(n)) * 6}px` }}>
            <span
              className="flex size-6 shrink-0 items-center justify-center rounded-full border-2 font-mono text-[11px] font-semibold"
              style={{ borderColor: layerTone(Number(n)), color: layerTone(Number(n)) }}
            >
              {n}
            </span>
            <span className="font-medium">{l.name}</span>
            <span className="hidden truncate text-xs text-subtle sm:inline">{l.question}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
