"use client";

import { useMemo, useState } from "react";
import { InputError } from "@/lib/sim/types";
import { PRESETS, meta, parseRequests, run } from "@/lib/sim/http";
import { Sequence } from "@/components/lessons/Sequence";
import { HttpMessage } from "@/components/lessons/HttpMessage";
import { OpsInput, VizShell } from "../engine/VizShell";
import { cn } from "@/lib/utils";

export default function HttpViz({ preset }: { preset?: string }) {
  const [src, setSrc] = useState(PRESETS.find((p) => p.name === preset)?.src ?? PRESETS[0]!.src);
  const { steps, error } = useMemo(() => {
    try {
      return { steps: run(parseRequests(src)), error: null };
    } catch (e) {
      return { steps: run(parseRequests(PRESETS[0]!.src)), error: e instanceof InputError ? e.message : String(e) };
    }
  }, [src]);

  return (
    <VizShell
      title={meta.title}
      fidelity={meta.fidelity}
      fidelityNote={meta.fidelityNote}
      steps={steps}
      input={
        <OpsInput
          presets={PRESETS.map((p) => ({ name: p.name, ops: p.src }))}
          value={src}
          onRun={setSrc}
          error={error}
          help={<>One request per line: <code>GET /books/42</code>, add <code>keep-alive</code> to reuse the connection, or <code>POST /books/42/reviews body=&#123;"rating":5&#125;</code>.</>}
        />
      }
      render={(step, level) => {
        const st = step.state;
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className={cn("rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold", st.connection === "open" ? "bg-[color-mix(in_oklch,var(--tip)_18%,transparent)] text-tip" : "bg-surface-2 text-subtle")}>
                TCP connection: {st.connection}
              </span>
              {st.connection === "open" && <span className="text-xs text-subtle">requests on this connection: {st.requestsOnConnection}</span>}
              {st.route && <span className="font-mono text-xs text-muted">server routing: {st.route}</span>}
            </div>
            {st.arrows.length > 0 && (
              <Sequence
                participants={["Client", "Server"]}
                messages={st.arrows.map((a) => ({ from: a.from, to: a.from === "Client" ? "Server" : "Client", label: a.label, kind: a.kind }))}
              />
            )}
            {st.current && <HttpMessage title={st.current.dir === "request" ? `Request · ${st.current.bytes} bytes` : `Response · ${st.current.bytes} bytes`} from={st.current.dir === "request" ? "client → server" : "server → client"} raw={st.current.text} />}
            {level === "advanced" && st.serverRead && (
              <p className="text-xs text-muted">
                The server's read loop stopped after <strong>{new TextEncoder().encode(st.serverRead).length}</strong> bytes: the position of the first \r\n\r\n.
              </p>
            )}
          </div>
        );
      }}
    />
  );
}
