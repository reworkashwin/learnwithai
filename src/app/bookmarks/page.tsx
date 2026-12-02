"use client";

import Link from "next/link";
import { BookmarkX } from "lucide-react";
import { useProgress } from "@/lib/progress/store";
import { useHydrated } from "@/lib/progress/hooks";

export default function BookmarksPage() {
  const hydrated = useHydrated();
  const bookmarks = useProgress((s) => s.bookmarks);
  const toggle = useProgress((s) => s.toggleBookmark);

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-8">
      <title>Bookmarks · Beyond Java</title>
      <h1 className="text-4xl font-semibold tracking-tight">Bookmarks</h1>
      <p className="mt-3 text-muted">Lessons you saved. They are stored in this browser only.</p>
      {hydrated && bookmarks.length === 0 && (
        <p className="mt-10 rounded-xl border border-dashed border-border p-8 text-center text-muted">
          No bookmarks yet. Use the Bookmark button at the end of any lesson.
        </p>
      )}
      <ul className="mt-8 space-y-2">
        {hydrated &&
          bookmarks.map((b) => (
            <li key={b.path} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4">
              <Link href={`/learn/${b.path}/`} className="min-w-0 flex-1">
                <div className="truncate font-medium hover:text-accent">{b.title}</div>
                <div className="truncate text-xs text-subtle">{b.path.split("/").slice(0, 2).join(" › ")}</div>
              </Link>
              <button
                type="button"
                onClick={() => toggle(b.path, b.title)}
                className="rounded-md p-2 text-subtle hover:bg-surface-2 hover:text-danger"
                aria-label={`Remove bookmark: ${b.title}`}
              >
                <BookmarkX className="size-4" />
              </button>
            </li>
          ))}
      </ul>
    </main>
  );
}
