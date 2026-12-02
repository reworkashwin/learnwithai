"use client";

import { useState } from "react";
import { CheckCircle2, XCircle, HelpCircle, RotateCcw } from "lucide-react";
import { useProgress } from "@/lib/progress/store";
import { cn } from "@/lib/utils";

export interface QuizOption {
  text: string;
  correct?: boolean;
  why: string;
}

/**
 * Single-answer knowledge check. Every option (right or wrong) carries an explanation
 * (docs/CONTENT_GUIDELINES.md §8). Records first-attempt correctness.
 */
export function Quiz({
  id,
  options,
  children,
  kind = "Check your understanding",
}: {
  id: string;
  options: QuizOption[];
  children: React.ReactNode;
  kind?: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [attempted, setAttempted] = useState(false);
  const record = useProgress((s) => s.recordQuiz);
  const answered = picked !== null;
  const correct = answered && options[picked]?.correct;

  const choose = (n: number) => {
    if (answered) return;
    setPicked(n);
    if (!attempted) {
      record(id, options[n]?.correct ? 1 : 0);
      setAttempted(true);
    }
  };

  return (
    <div className="wide rounded-xl border border-border bg-surface p-5">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-accent">
        <HelpCircle className="size-4" aria-hidden /> {kind}
      </div>
      <div className="layer-body text-[16px] font-medium">{children}</div>
      <ul className="mt-4 space-y-2" role="list">
        {options.map((o, n) => {
          const isPicked = picked === n;
          const reveal = answered && (isPicked || o.correct);
          return (
            <li key={n}>
              <button
                type="button"
                onClick={() => choose(n)}
                disabled={answered}
                aria-pressed={isPicked}
                className={cn(
                  "w-full rounded-lg border px-4 py-2.5 text-left text-[15px] transition-colors",
                  !answered && "border-border hover:border-accent hover:bg-accent-soft",
                  answered && o.correct && "border-tip bg-[color-mix(in_oklch,var(--tip)_9%,transparent)]",
                  answered && isPicked && !o.correct && "border-danger bg-[color-mix(in_oklch,var(--danger)_8%,transparent)]",
                  answered && !reveal && "border-border opacity-70",
                )}
              >
                <span className="flex items-start gap-2">
                  {answered && o.correct ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-tip" aria-label="Correct answer" />
                  ) : answered && isPicked ? (
                    <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-label="Your answer (incorrect)" />
                  ) : (
                    <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-border-strong text-[10px] text-subtle">
                      {String.fromCharCode(65 + n)}
                    </span>
                  )}
                  <span className="font-mono text-[14px] [font-family:inherit]">{o.text}</span>
                </span>
                {answered && <span className="mt-1.5 block pl-6 text-sm text-muted">{o.why}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {answered && (
        <div className="mt-4 flex items-center gap-3" aria-live="polite">
          <span className={cn("text-sm font-semibold", correct ? "text-tip" : "text-danger")}>
            {correct ? "Correct." : "Not quite. Read the explanations above."}
          </span>
          <button type="button" onClick={() => setPicked(null)} className="ml-auto inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
            <RotateCcw className="size-3.5" /> Try again
          </button>
        </div>
      )}
    </div>
  );
}
