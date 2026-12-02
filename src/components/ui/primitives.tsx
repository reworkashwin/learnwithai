import { cn } from "@/lib/utils";
import type { LessonStatus } from "@/lib/curriculum/schema";

export function ProgressBar({ value, className, label }: { value: number; className?: string; label?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-2", className)}
    >
      <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${value}%` }} />
    </div>
  );
}

const STATUS_STYLE: Record<LessonStatus, string> = {
  planned: "border-border text-subtle",
  outlined: "border-border text-muted",
  draft: "border-warn/40 text-warn",
  review: "border-note/40 text-note",
  complete: "border-tip/40 text-tip",
};
const STATUS_LABEL: Record<LessonStatus, string> = {
  planned: "Planned",
  outlined: "Outlined",
  draft: "Draft",
  review: "In review",
  complete: "Ready",
};

export function StatusBadge({ status, className }: { status: LessonStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-px text-[11px] font-medium uppercase tracking-wide",
        STATUS_STYLE[status],
        className,
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-xs text-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("text-xs font-semibold uppercase tracking-[0.08em] text-subtle", className)}>{children}</div>;
}
