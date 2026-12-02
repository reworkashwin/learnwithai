"use client";

import { useEffect, useState } from "react";
import { Microscope, ChevronRight } from "lucide-react";
import { useProgress } from "@/lib/progress/store";
import { useHydrated } from "@/lib/progress/hooks";
import { cn } from "@/lib/utils";

/** Optional extra depth. Collapsed except in "Under the hood" view. */
export function DeepDive({ title, children }: { title: string; children: React.ReactNode }) {
  const hydrated = useHydrated();
  const depth = useProgress((s) => s.depth);
  const auto = hydrated && depth === "under-the-hood";
  const [open, setOpen] = useState(auto);
  useEffect(() => setOpen(auto), [auto]);

  return (
    <aside
      className="rounded-lg border px-4 py-3"
      style={{ borderColor: "color-mix(in oklch, var(--deep) 35%, transparent)", background: "color-mix(in oklch, var(--deep) 5%, transparent)" }}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 text-left text-sm font-semibold text-deep"
      >
        <Microscope className="size-4" aria-hidden />
        <span>Deep dive: {title}</span>
        <ChevronRight className={cn("ml-auto size-4 transition-transform", open && "rotate-90")} />
      </button>
      <div hidden={!open} className="layer-body mt-3 text-[15.5px]">
        {children}
      </div>
    </aside>
  );
}
