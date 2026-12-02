"use client";

import Link from "next/link";
import { CheckCircle2, CircleDashed } from "lucide-react";
import { useProgress } from "@/lib/progress/store";
import { useHydrated } from "@/lib/progress/hooks";

export function PrereqChips({ items }: { items: { path: string; title: string; href: string }[] }) {
  const hydrated = useHydrated();
  const lessons = useProgress((s) => s.lessons);
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((p) => {
        const done = hydrated && lessons[p.path]?.completedAt;
        return (
          <li key={p.path}>
            <Link
              href={p.href}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-sm text-muted hover:border-border-strong hover:text-fg"
            >
              {done ? <CheckCircle2 className="size-3.5 text-tip" /> : <CircleDashed className="size-3.5 text-subtle" />}
              {p.title}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
