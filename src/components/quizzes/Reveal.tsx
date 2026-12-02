"use client";

import { useState } from "react";
import { Eye } from "lucide-react";

export function Reveal({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (open) return <>{children}</>;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm text-muted hover:border-accent hover:text-fg"
    >
      <Eye className="size-4" /> {label}
    </button>
  );
}
