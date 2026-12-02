import type { Metadata } from "next";
import Link from "next/link";
import { curriculum, resolveRef } from "@/lib/curriculum";

export const metadata: Metadata = { title: "Glossary" };

export default function GlossaryPage() {
  const terms = [...curriculum.glossary].sort((a, b) => a.term.localeCompare(b.term));
  const groups = new Map<string, typeof terms>();
  for (const t of terms) {
    const k = /[a-z]/i.test(t.term[0]!) ? t.term[0]!.toUpperCase() : "#";
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-8">
      <h1 className="text-4xl font-semibold tracking-tight">Glossary</h1>
      <p className="mt-3 text-lg text-muted">
        Every technical term on the platform, linked to the lesson that introduces it. Lessons may use a term only after it has
        been introduced.
      </p>
      {terms.length === 0 && <p className="mt-10 text-muted">No terms yet.</p>}
      <div className="mt-10 space-y-10">
        {[...groups].map(([letter, ts]) => (
          <section key={letter} aria-labelledby={`g-${letter}`}>
            <h2 id={`g-${letter}`} className="border-b border-border pb-1 font-mono text-sm font-semibold text-subtle">
              {letter}
            </h2>
            <dl className="mt-4 space-y-5">
              {ts.map((t) => {
                const intro = t.introducedIn ? resolveRef(t.introducedIn) : undefined;
                return (
                  <div key={t.id} id={t.id} className="scroll-mt-20 rounded-lg target:bg-accent-soft target:p-3">
                    <dt className="font-semibold">{t.term}</dt>
                    <dd className="mt-1 leading-relaxed text-muted">{t.definition}</dd>
                    {intro && (
                      <dd className="mt-1 text-sm">
                        <Link href={intro.href} className="text-accent">
                          Introduced in: {intro.title}
                        </Link>
                      </dd>
                    )}
                  </div>
                );
              })}
            </dl>
          </section>
        ))}
      </div>
    </main>
  );
}
