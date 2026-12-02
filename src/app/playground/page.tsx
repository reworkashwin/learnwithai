import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { VIZ_CATALOG } from "@/components/visualizations/catalog";
import { Fidelity } from "@/components/lessons/Fidelity";

export const metadata: Metadata = { title: "Playground" };

export default function PlaygroundPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-8">
      <h1 className="text-4xl font-semibold tracking-tight">Playground</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        Every interactive visualization in one place. Change the input, step through the execution, and switch to Advanced
        view to see the internals. Each one is also embedded in the lesson that explains it.
      </p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2">
        {VIZ_CATALOG.map((v) => (
          <li key={v.id}>
            <Link href={`/playground/${v.id}/`} className="group block h-full rounded-xl border border-border bg-surface p-5 hover:border-border-strong">
              <div className="flex items-center justify-between text-xs text-subtle">
                <span>{v.module}</span>
                <Fidelity level={v.fidelity} label={v.fidelity === "impl" ? v.implLabel : undefined} />
              </div>
              <h2 className="mt-2 text-lg font-semibold group-hover:text-accent">{v.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{v.summary}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent">
                Open <ArrowRight className="size-4" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
