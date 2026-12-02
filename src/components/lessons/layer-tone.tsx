import { cn } from "@/lib/utils";

/** Layer colors: outer (problem / real world) → mid (architecture, execution, runtime) → core (JVM, source). */
export const layerTone = (n: number) =>
  n <= 3 || n >= 9 ? "var(--layer-outer)" : n <= 6 ? "var(--layer-mid)" : "var(--layer-core)";

export function LayerDots({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-[3px]", className)} aria-hidden>
      {Array.from({ length: 10 }, (_, i) => (
        <span
          key={i}
          className="size-[5px] rounded-full"
          style={{ background: i + 1 === n ? layerTone(n) : "var(--border-strong)", opacity: i + 1 === n ? 1 : 0.55 }}
        />
      ))}
    </span>
  );
}
