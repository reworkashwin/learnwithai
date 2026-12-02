import { cn } from "@/lib/utils";
import type { Source } from "@/lib/curriculum/schema";

export type FidelityLevel = "spec" | "impl" | "model";

const FIDELITY: Record<FidelityLevel, { label: string; title: string; className: string }> = {
  spec: {
    label: "Spec",
    title: "Guaranteed by a specification (JLS, JVMS, Javadoc contract, RFC). Every conforming implementation behaves this way.",
    className: "bg-accent text-accent-fg border-accent",
  },
  impl: {
    label: "Implementation",
    title: "True for the named implementation (e.g. OpenJDK HotSpot, Spring, Tomcat) at the stated version. Not guaranteed by a specification; may differ elsewhere or change later.",
    className: "border-deep text-deep",
  },
  model: {
    label: "Teaching model",
    title: "A deliberate simplification to build intuition. The text says what is simplified.",
    className: "border-dashed border-border-strong text-muted",
  },
};

export function Fidelity({ level, label }: { level: FidelityLevel; label?: string }) {
  const f = FIDELITY[level];
  return (
    <span
      title={f.title}
      className={cn(
        "inline-flex translate-y-[-1px] items-center rounded border px-1.5 py-px align-middle text-[10.5px] font-semibold uppercase tracking-wide",
        f.className,
      )}
    >
      {label ?? f.label}
    </span>
  );
}

function SourceLink({ source }: { source?: Source }) {
  if (!source) return null;
  return (
    <a href={source.url} target="_blank" rel="noreferrer" className="mt-2 block text-xs text-subtle underline-offset-2 hover:underline">
      Source: {source.label} ↗
    </a>
  );
}

export function Spec({ children, source }: { children: React.ReactNode; source?: Source }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Fidelity level="spec" /> Guaranteed by the specification
      </div>
      <div className="text-[15px] leading-relaxed [&_p+p]:mt-2">{children}</div>
      <SourceLink source={source} />
    </div>
  );
}

export function Impl({
  children,
  source,
  version = "OpenJDK HotSpot",
}: {
  children: React.ReactNode;
  source?: Source;
  version?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Fidelity level="impl" label={version.split(" (")[0]} /> What {version} does
      </div>
      <div className="text-[15px] leading-relaxed [&_p+p]:mt-2">{children}</div>
      <SourceLink source={source} />
    </div>
  );
}

export function SpecVsImpl({ children }: { children: React.ReactNode }) {
  return <div className="wide grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 [&>*]:min-w-0">{children}</div>;
}
