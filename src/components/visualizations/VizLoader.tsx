"use client";

import dynamic from "next/dynamic";

/** Each visualization is its own lazily-loaded chunk (VISUALIZATION_GUIDELINES §2.5). */
const Loading = () => (
  <div className="wide flex h-48 items-center justify-center rounded-xl border border-dashed border-border text-sm text-subtle">
    Loading the interactive visualization…
  </div>
);

type VizProps = { codeHtml?: string; preset?: string; javap?: string };
const REGISTRY: Record<string, React.ComponentType<VizProps>> = {
  "class-loading-pipeline": dynamic(() => import("./classloading/ClassLoadingViz"), { ssr: false, loading: Loading }),
  "object-creation": dynamic(() => import("./object-creation/ObjectCreationViz"), { ssr: false, loading: Loading }),
  "gc-algorithms": dynamic(() => import("./gc-algorithms/GcAlgorithmsViz"), { ssr: false, loading: Loading }),
  "gc-generational": dynamic(() => import("./gc-generational/GcGenerationalViz"), { ssr: false, loading: Loading }),
  "reference-types": dynamic(() => import("./reference-types/ReferenceTypesViz"), { ssr: false, loading: Loading }),
  "bytecode-stepper": dynamic(() => import("./bytecode/BytecodeViz"), { ssr: false, loading: Loading }),
  hashmap: dynamic(() => import("./hashmap/HashMapViz"), { ssr: false, loading: Loading }),
  "jvm-memory": dynamic(() => import("./jvm-memory/JvmMemoryViz"), { ssr: false, loading: Loading }),
  "thread-lifecycle": dynamic(() => import("./threads/ThreadsViz"), { ssr: false, loading: Loading }),
  "http-request-response": dynamic(() => import("./http/HttpViz"), { ssr: false, loading: Loading }),
  "servlet-lifecycle": dynamic(() => import("./servlet/ServletViz"), { ssr: false, loading: Loading }),
  "ioc-container": dynamic(() => import("./ioc/IocViz"), { ssr: false, loading: Loading }),
  "dispatcher-servlet": dynamic(() => import("./dispatcher/DispatcherViz"), { ssr: false, loading: Loading }),
};

export function VizLoader({ id, ...props }: { id: string } & VizProps) {
  const C = REGISTRY[id];
  if (!C) return <p className="text-danger">Unknown visualization: {id}</p>;
  return <C {...props} />;
}
