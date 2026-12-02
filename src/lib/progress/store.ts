"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

/** docs/ARCHITECTURE.md §7 — versioned, local-first progress. */
export const STORAGE_KEY = "bj:v1:progress";
export const SCHEMA_VERSION = 1;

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
export interface QuizResult {
  bestScore: number;
  attempts: number;
}

export interface ProgressData {
  lessons: Record<string, LessonProgress>;
  bookmarks: Bookmark[];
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
  importData: (json: string) => { ok: true } | { ok: false; error: string };
  reset: () => void;
}

const empty: ProgressData = { lessons: {}, bookmarks: [], quizzes: {}, recent: [], depth: "deep" };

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
      partialize: ({ lessons, bookmarks, quizzes, recent, depth }) => ({ lessons, bookmarks, quizzes, recent, depth }),
      // Future schema changes: add `if (version < 2) { … }` steps here.
      migrate: (persisted) => sanitize(persisted) ?? empty,
      skipHydration: true,
    },
  ),
);

export function exportProgress(): string {
  const { lessons, bookmarks, quizzes, recent, depth } = useProgress.getState();
  return JSON.stringify(
    { app: "beyond-java", schemaVersion: SCHEMA_VERSION, exportedAt: now(), data: { lessons, bookmarks, quizzes, recent, depth } },
    null,
    2,
  );
}
