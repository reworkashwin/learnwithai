"use client";

import { useRef, useState } from "react";
import { Download, Upload, RotateCcw, CheckCircle2, BookOpen, Bookmark, HelpCircle, AlertTriangle, StickyNote } from "lucide-react";
import { exportProgress, isStorageAvailable, useProgress } from "@/lib/progress/store";
import { useHydrated } from "@/lib/progress/hooks";

export function ProgressTools() {
  const hydrated = useHydrated();
  const lessons = useProgress((s) => s.lessons);
  const bookmarks = useProgress((s) => s.bookmarks);
  const quizzes = useProgress((s) => s.quizzes);
  const notes = useProgress((s) => s.notes);
  const importData = useProgress((s) => s.importData);
  const reset = useProgress((s) => s.reset);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const completed = Object.values(lessons).filter((l) => l.completedAt).length;
  const visited = Object.keys(lessons).length;
  const quizCount = Object.keys(quizzes).length;
  const firstTry = Object.values(quizzes).filter((q) => q.bestScore === 1).length;

  const download = () => {
    const blob = new Blob([exportProgress()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `beyond-java-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const res = importData(await f.text());
    setMsg(res.ok ? { ok: true, text: "Progress imported." } : { ok: false, text: res.error });
    if (fileRef.current) fileRef.current.value = "";
  };

  const stats = [
    { icon: CheckCircle2, label: "Lessons completed", value: completed },
    { icon: BookOpen, label: "Lessons visited", value: visited },
    { icon: HelpCircle, label: "Checks answered right first try", value: `${firstTry}/${quizCount}` },
    { icon: Bookmark, label: "Bookmarks", value: bookmarks.length },
    { icon: StickyNote, label: "Lesson notes", value: notes.length },
  ];

  return (
    <div className="mt-8">
      {hydrated && !isStorageAvailable() && (
        <p className="mb-4 flex items-center gap-2 rounded-lg border border-warn/40 p-3 text-sm text-warn">
          <AlertTriangle className="size-4" /> This browser is blocking local storage. Progress is kept only until you close the
          tab.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-xl border border-border bg-surface p-4">
            <Icon className="size-4 text-accent" />
            <div className="mt-2 text-2xl font-semibold tabular-nums">{hydrated ? value : "–"}</div>
            <div className="text-xs text-subtle">{label}</div>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={download} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-surface-2">
          <Download className="size-4" /> Export progress
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-surface-2"
        >
          <Upload className="size-4" /> Import progress
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <button
          type="button"
          onClick={() => {
            if (window.confirm("Reset all progress, bookmarks, lesson notes and quiz results in this browser? This cannot be undone."))
              reset();
          }}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-subtle hover:text-danger"
        >
          <RotateCcw className="size-4" /> Reset
        </button>
      </div>
      {msg && (
        <p role="status" className={`mt-3 text-sm ${msg.ok ? "text-tip" : "text-danger"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
