import { Info, Lightbulb, TriangleAlert, ShieldAlert, History as HistoryIcon, Shapes } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "note" | "tip" | "warn" | "danger" | "history" | "analogy";
const TONE: Record<Tone, { color: string; icon: React.ElementType; label: string }> = {
  note: { color: "var(--note)", icon: Info, label: "Note" },
  tip: { color: "var(--tip)", icon: Lightbulb, label: "Tip" },
  warn: { color: "var(--warn)", icon: TriangleAlert, label: "Common mistake" },
  danger: { color: "var(--danger)", icon: ShieldAlert, label: "Danger" },
  history: { color: "var(--history)", icon: HistoryIcon, label: "History" },
  analogy: { color: "var(--analogy)", icon: Shapes, label: "Analogy" },
};

export function Callout({
  tone,
  title,
  children,
  className,
}: {
  tone: Tone;
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const t = TONE[tone];
  const Icon = t.icon;
  return (
    <aside
      className={cn("rounded-r-lg border-l-[3px] px-4 py-3 text-[15.5px] leading-relaxed", className)}
      style={{ borderColor: t.color, background: `color-mix(in oklch, ${t.color} 7%, transparent)` }}
    >
      <div className="mb-1 flex items-center gap-2 text-sm font-semibold" style={{ color: t.color }}>
        <Icon className="size-4" aria-hidden />
        {title ?? t.label}
      </div>
      <div className="callout-body space-y-2 [&_p]:!mt-2 first:[&_p]:!mt-0">{children}</div>
    </aside>
  );
}

export const Note = (p: { title?: string; children: React.ReactNode }) => <Callout tone="note" {...p} />;
export const Tip = (p: { title?: string; children: React.ReactNode }) => <Callout tone="tip" {...p} />;
export const Mistake = (p: { title?: string; children: React.ReactNode }) => <Callout tone="warn" {...p} />;
export const Danger = (p: { title?: string; children: React.ReactNode }) => <Callout tone="danger" {...p} />;
export const History = (p: { title?: string; children: React.ReactNode }) => <Callout tone="history" {...p} />;

/** An analogy must always say where it stops being true (CONTENT_GUIDELINES §5). */
export function Analogy({ title, breaks, children }: { title: string; breaks: React.ReactNode; children: React.ReactNode }) {
  return (
    <Callout tone="analogy" title={`Analogy: ${title}`}>
      {children}
      <p className="!mt-3 border-t border-border pt-2 text-sm text-muted">
        <span className="font-semibold text-fg">Where the analogy breaks: </span>
        {breaks}
      </p>
    </Callout>
  );
}
