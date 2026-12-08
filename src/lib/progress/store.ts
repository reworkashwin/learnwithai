"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

/** docs/ARCHITECTURE.md §7 — versioned, local-first progress. */
export const STORAGE_KEY = "bj:v1:progress";
export const SCHEMA_VERSION = 2;

export type Depth = "simple" | "deep" | "under-the-hood";

export interface LessonProgress {
  completedAt?: string;
  lastVisitedAt: string;
  scrollPct?: number;
}
export interface Bookmark {
  path: string;
  title: string;
  createdAt: string;
}

export interface LessonNote {
  id: string;
  lessonPath: string;
  quote: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}
export interface QuizResult {
  bestScore: number;
  attempts: number;
}

export interface ProgressData {
  lessons: Record<string, LessonProgress>;
  bookmarks: Bookmark[];
  notes: LessonNote[];
  quizzes: Record<string, QuizResult>;
  recent: string[];
  depth: Depth;
}

interface ProgressActions {
  visit: (path: string) => void;
  setScroll: (path: string, pct: number) => void;
  toggleComplete: (path: string) => void;
  toggleBookmark: (path: string, title: string) => void;
  recordQuiz: (id: string, score: number) => void;
  setDepth: (d: Depth) => void;
  addNote: (note: Pick<LessonNote, "id" | "lessonPath" | "quote" | "body">) => void;
  updateNote: (id: string, patch: { body?: string; quote?: string }) => void;
  deleteNote: (id: string) => void;
  importData: (json: string) => { ok: true } | { ok: false; error: string };
  reset: () => void;
}

const empty: ProgressData = { lessons: {}, bookmarks: [], notes: [], quizzes: {}, recent: [], depth: "deep" };

function sanitizeNotes(raw: unknown): LessonNote[] {
  if (!Array.isArray(raw)) return [];
  const out: LessonNote[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const n = item as Partial<LessonNote>;
    if (typeof n.id !== "string" || typeof n.lessonPath !== "string" || typeof n.quote !== "string") continue;
    if (typeof n.body !== "string") continue;
    out.push({
      id: n.id,
      lessonPath: n.lessonPath,
      quote: n.quote,
      body: n.body,
      createdAt: typeof n.createdAt === "string" ? n.createdAt : now(),
      updatedAt: typeof n.updatedAt === "string" ? n.updatedAt : now(),
    });
  }
  return out;
}

/** Never let storage failures (private mode, quota, disabled) break the page. */
let storageAvailable = true;
const memory = new Map<string, string>();
const safeStorage: StateStorage = {
  getItem: (k) => {
    try {
      return window.localStorage.getItem(k);
    } catch {
      storageAvailable = false;
      return memory.get(k) ?? null;
    }
  },
  setItem: (k, v) => {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      storageAvailable = false;
      memory.set(k, v);
    }
  },
  removeItem: (k) => {
    try {
      window.localStorage.removeItem(k);
    } catch {
      memory.delete(k);
    }
  },
};
export const isStorageAvailable = () => storageAvailable;

const now = () => new Date().toISOString();

function sanitize(input: unknown): ProgressData | null {
  if (!input || typeof input !== "object") return null;
  const d = input as Partial<ProgressData>;
  return {
    lessons: d.lessons && typeof d.lessons === "object" ? d.lessons : {},
    bookmarks: Array.isArray(d.bookmarks) ? d.bookmarks : [],
    notes: sanitizeNotes(d.notes),
    quizzes: d.quizzes && typeof d.quizzes === "object" ? d.quizzes : {},
    recent: Array.isArray(d.recent) ? d.recent.slice(0, 20) : [],
    depth: d.depth === "simple" || d.depth === "under-the-hood" ? d.depth : "deep",
  };
}

export const useProgress = create<ProgressData & ProgressActions>()(
  persist(
    (set, get) => ({
      ...empty,
      visit: (path) =>
        set((s) => ({
          lessons: { ...s.lessons, [path]: { ...s.lessons[path], lastVisitedAt: now() } },
          recent: [path, ...s.recent.filter((p) => p !== path)].slice(0, 20),
        })),
      setScroll: (path, pct) =>
        set((s) => {
          const cur = s.lessons[path];
          if (!cur || Math.abs((cur.scrollPct ?? 0) - pct) < 0.05) return s;
          return { lessons: { ...s.lessons, [path]: { ...cur, scrollPct: Math.max(cur.scrollPct ?? 0, pct) } } };
        }),
      toggleComplete: (path) =>
        set((s) => {
          const cur = s.lessons[path] ?? { lastVisitedAt: now() };
          return {
            lessons: { ...s.lessons, [path]: { ...cur, completedAt: cur.completedAt ? undefined : now() } },
          };
        }),
      toggleBookmark: (path, title) =>
        set((s) =>
          s.bookmarks.some((b) => b.path === path)
            ? { bookmarks: s.bookmarks.filter((b) => b.path !== path) }
            : { bookmarks: [{ path, title, createdAt: now() }, ...s.bookmarks] },
        ),
      recordQuiz: (id, score) =>
        set((s) => {
          const cur = s.quizzes[id];
          return {
            quizzes: {
              ...s.quizzes,
              [id]: { bestScore: Math.max(cur?.bestScore ?? 0, score), attempts: (cur?.attempts ?? 0) + 1 },
            },
          };
        }),
      setDepth: (depth) => set({ depth }),
      addNote: (note) => {
        const t = now();
        set((s) => ({
          notes: [
            { ...note, createdAt: t, updatedAt: t },
            ...s.notes.filter((n) => n.id !== note.id),
          ],
        }));
      },
      updateNote: (id, patch) =>
        set((s) => ({
          notes: s.notes.map((n) =>
            n.id === id
              ? {
                  ...n,
                  ...patch,
                  updatedAt: now(),
                }
              : n,
          ),
        })),
      deleteNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),
      importData: (json) => {
        try {
          const parsed = JSON.parse(json);
          if (parsed?.app !== "beyond-java") return { ok: false, error: "This file is not a Beyond Java progress export." };
          const data = sanitize(parsed.data);
          if (!data) return { ok: false, error: "The file is missing progress data." };
          set(data);
          return { ok: true };
        } catch {
          return { ok: false, error: "The file is not valid JSON." };
        }
      },
      reset: () => set({ ...empty, depth: get().depth }),
    }),
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ lessons, bookmarks, notes, quizzes, recent, depth }) => ({
        lessons,
        bookmarks,
        notes,
        quizzes,
        recent,
        depth,
      }),
      migrate: (persisted, version) => {
        const data = sanitize(persisted) ?? empty;
        if (version < 2) return { ...data, notes: data.notes ?? [] };
        return data;
      },
      skipHydration: true,
    },
  ),
);

export function exportProgress(): string {
  const { lessons, bookmarks, notes, quizzes, recent, depth } = useProgress.getState();
  return JSON.stringify(
    {
      app: "beyond-java",
      schemaVersion: SCHEMA_VERSION,
      exportedAt: now(),
      data: { lessons, bookmarks, notes, quizzes, recent, depth },
    },
    null,
    2,
  );
}
