import type { Metadata } from "next";
import Link from "next/link";
import { EVOLUTION_STAGES, modules, lessonsOf, isPublished } from "@/lib/curriculum";
import { LESSON_STATUSES } from "@/lib/curriculum/schema";
import { StatusBadge } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Roadmap" };

export default function RoadmapPage() {
  const totals = Object.fromEntries(LESSON_STATUSES.map((s) => [s, 0])) as Record<string, number>;
  for (const m of modules) for (const s of LESSON_STATUSES) totals[s]! += m.statusCounts[s];

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-8">
      <h1 className="text-4xl font-semibold tracking-tight">The complete roadmap</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        From OOP fundamentals to a production-ready Java developer: {modules.length} modules and{" "}
        {modules.reduce((n, m) => n + m.lessonCount, 0)} lessons. Planned lessons show their outline. A lesson gets its own page
        only once it meets the quality bar.
      </p>
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        {LESSON_STATUSES.map((s) =>
          totals[s] ? (
            <span key={s} className="inline-flex items-center gap-1.5">
              <StatusBadge status={s} /> <span className="text-subtle">{totals[s]}</span>
            </span>
          ) : null,
        )}
      </div>

      <div className="mt-12 space-y-14">
        {EVOLUTION_STAGES.map((stage) => {
          const ms = modules.filter((m) => m.evolutionStage === stage.stage);
          if (!ms.length) return null;
          return (
            <section key={stage.stage} aria-labelledby={`stage-${stage.stage}`}>
              <div className="flex items-baseline gap-3 border-b border-border pb-2">
                <span className="font-mono text-xs text-subtle">Stage {stage.stage}</span>
                <h2 id={`stage-${stage.stage}`} className="text-xl font-semibold">
                  {stage.title}
                </h2>
                <span className="hidden text-sm text-subtle sm:inline">{stage.detail}</span>
              </div>
              <div className="mt-6 space-y-8">
                {ms.map((m) => (
                  <div key={m.slug} id={m.slug} className="scroll-mt-20">
                    <Link href={`/learn/${m.slug}/`} className="group">
                      <div className="font-mono text-xs text-subtle">{m.code}</div>
                      <h3 className="text-lg font-semibold group-hover:text-accent">{m.title}</h3>
                    </Link>
                    <p className="mt-1 max-w-3xl text-sm text-muted">{m.why}</p>
                    <div className="mt-4 grid gap-x-8 gap-y-4 md:grid-cols-2">
                      {m.chapters.map((c) => (
                        <div key={c.slug}>
                          <Link href={`/learn/${m.slug}/${c.slug}/`} className="text-sm font-semibold hover:text-accent">
                            {c.code.replace("C", "")}. {c.title}
                          </Link>
                          <ul className="mt-1 space-y-0.5 text-[13px]">
                            {lessonsOf(c).map((l) => (
                              <li key={l.slug} className="flex items-center gap-2">
                                <span
                                  className={`size-1.5 shrink-0 rounded-full ${isPublished(l.status) ? "bg-accent" : "bg-border-strong"}`}
                                  aria-hidden
                                />
                                {isPublished(l.status) ? (
                                  <Link href={`/learn/${l.path}/`} className="text-fg hover:text-accent">
                                    {l.title}
                                  </Link>
                                ) : (
                                  <span className="text-muted">{l.title}</span>
                                )}
                                {l.depth === "deep-dive" && <span className="text-[10px] text-deep">deep</span>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
