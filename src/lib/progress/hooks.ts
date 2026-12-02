"use client";

import { useEffect, useState } from "react";
import { useProgress } from "./store";

/**
 * Progress lives in localStorage, which doesn't exist during static rendering.
 * `skipHydration` + this hook rehydrate once on the client and report readiness,
 * so components can avoid a server/client mismatch.
 */
export function useHydrated() {
  const [hydrated, setHydrated] = useState(useProgress.persist.hasHydrated());
  useEffect(() => {
    const unsub = useProgress.persist.onFinishHydration(() => setHydrated(true));
    if (!useProgress.persist.hasHydrated()) void useProgress.persist.rehydrate();
    else setHydrated(true);
    return unsub;
  }, []);
  return hydrated;
}

export function useIsComplete(path: string) {
  const hydrated = useHydrated();
  const done = useProgress((s) => Boolean(s.lessons[path]?.completedAt));
  return hydrated && done;
}

export function useCompletedCount(paths: string[]) {
  const hydrated = useHydrated();
  const lessons = useProgress((s) => s.lessons);
  if (!hydrated) return 0;
  return paths.filter((p) => lessons[p]?.completedAt).length;
}
