"use client";

import { useCompletedCount } from "@/lib/progress/hooks";
import { ProgressBar } from "@/components/ui/primitives";
import { pct } from "@/lib/utils";

export function ModuleProgress({ paths, total, compact }: { paths: string[]; total: number; compact?: boolean }) {
  const done = useCompletedCount(paths);
  if (compact)
    return (
      <div className="flex items-center gap-2">
        <ProgressBar value={pct(done, paths.length)} className="h-1" />
        <span className="shrink-0 text-[11px] tabular-nums text-subtle">
          {done}/{paths.length}
        </span>
      </div>
    );
  return (
    <div>
      <ProgressBar value={pct(done, paths.length)} />
      <p className="mt-2 text-xs text-subtle">
        {paths.length === 0
          ? `${total} lessons planned. None published yet.`
          : `${done} of ${paths.length} available lessons completed · ${total} lessons in the full module`}
      </p>
    </div>
  );
}
