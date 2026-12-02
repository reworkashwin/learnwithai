"use client";

import * as Popover from "@radix-ui/react-popover";
import Link from "next/link";

export function TermPopover({
  term,
  definition,
  introHref,
  introTitle,
  children,
}: {
  term: string;
  definition: string;
  introHref?: string;
  introTitle?: string;
  children: React.ReactNode;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="cursor-help underline decoration-dotted decoration-[1.5px] underline-offset-[3px] [text-decoration-color:var(--text-subtle)] hover:[text-decoration-color:var(--accent)]"
        >
          {children}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-80 rounded-xl border border-border bg-surface p-4 text-sm shadow-xl"
        >
          <div className="font-semibold">{term}</div>
          <p className="mt-1 leading-relaxed text-muted">{definition}</p>
          {introHref && (
            <Link href={introHref} className="mt-2 inline-block text-xs font-medium text-accent">
              Introduced in: {introTitle} →
            </Link>
          )}
          <Popover.Arrow className="fill-[var(--surface)]" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
