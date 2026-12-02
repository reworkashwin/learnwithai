import type { Metadata } from "next";
import Link from "next/link";
import { modules, moduleLessons, isPublished } from "@/lib/curriculum";
import { ModuleProgress } from "@/components/progress/ModuleProgress";
import { ProgressTools } from "@/components/progress/ProgressTools";

export const metadata: Metadata = { title: "Progress" };

export default function ProgressPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-8">
      <h1 className="text-4xl font-semibold tracking-tight">Your progress</h1>
      <p className="mt-3 text-muted">
        Progress is stored locally in this browser. There is no account. Export it to back it up or to move it to another device.
      </p>
      <ProgressTools />
      <section className="mt-12" aria-labelledby="by-module">
        <h2 id="by-module" className="text-xl font-semibold">
          By module
        </h2>
        <ul className="mt-5 space-y-3">
          {modules.map((m) => {
            const pub = moduleLessons(m).filter((l) => isPublished(l.status)).map((l) => l.path);
            return (
              <li key={m.slug} className="grid items-center gap-2 rounded-xl border border-border bg-surface p-4 sm:grid-cols-[1fr_260px]">
                <Link href={`/learn/${m.slug}/`} className="hover:text-accent">
                  <span className="mr-2 font-mono text-xs text-subtle">{m.code}</span>
                  <span className="font-medium">{m.shortTitle}</span>
                </Link>
                {pub.length ? (
                  <ModuleProgress paths={pub} total={m.lessonCount} compact />
                ) : (
                  <span className="text-xs text-subtle">No lessons published yet ({m.lessonCount} planned)</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
