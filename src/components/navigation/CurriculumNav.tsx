"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Collapsible from "@radix-ui/react-collapsible";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronRight, CheckCircle2, Circle, CircleDot, PanelLeft, X, ArrowLeft } from "lucide-react";
import type { NavChapter, NavModule } from "@/lib/curriculum";
import { useProgress } from "@/lib/progress/store";
import { useHydrated } from "@/lib/progress/hooks";
import { cn, pct } from "@/lib/utils";
import { ProgressBar } from "@/components/ui/primitives";

interface Props {
  module: NavModule & { title: string };
  modules: NavModule[];
  chapters: NavChapter[];
}

export function CurriculumNav(props: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      {/* Desktop */}
      <aside
        aria-label="Module navigation"
        className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-[280px] shrink-0 border-r border-border lg:block"
      >
        <NavBody {...props} />
      </aside>

      {/* Mobile drawer */}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <button
            type="button"
            className="fixed bottom-4 left-4 z-30 flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2 text-sm shadow-lg lg:hidden"
          >
            <PanelLeft className="size-4" /> {props.module.code} lessons
          </button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30 lg:hidden" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-[300px] max-w-[85vw] border-r border-border bg-bg shadow-xl lg:hidden">
            <Dialog.Title className="sr-only">{props.module.shortTitle} lessons</Dialog.Title>
            <Dialog.Close className="absolute right-3 top-3 rounded-md p-1.5 text-muted hover:bg-surface-2" aria-label="Close">
              <X className="size-4" />
            </Dialog.Close>
            <NavBody {...props} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

function NavBody({ module, chapters }: Props) {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const lessons = useProgress((s) => s.lessons);
  const isDone = (p: string) => hydrated && Boolean(lessons[p]?.completedAt);
  const done = module.publishedPaths.filter(isDone).length;

  return (
    <div className="scrollbar-thin flex h-full flex-col overflow-y-auto px-3 pb-24 pt-4">
      <Link href="/roadmap/" className="mb-3 flex items-center gap-1.5 px-2 text-xs text-subtle hover:text-fg">
        <ArrowLeft className="size-3.5" /> All modules
      </Link>
      <Link href={`/learn/${module.slug}/`} className="rounded-lg px-2 py-1.5 hover:bg-surface-2">
        <div className="text-xs font-medium text-subtle">{module.code}</div>
        <div className="font-semibold leading-snug">{module.shortTitle}</div>
      </Link>
      <div className="px-2 pb-3 pt-2">
        <ProgressBar value={pct(done, module.publishedPaths.length)} label={`${module.shortTitle} progress`} />
        <div className="mt-1.5 text-[11px] text-subtle">
          {done}/{module.publishedPaths.length} available lessons completed · {module.lessonCount} planned in total
        </div>
      </div>

      <nav aria-label={`${module.shortTitle} chapters`} className="space-y-0.5">
        {chapters.map((c) => {
          const active = pathname.startsWith(`/learn/${module.slug}/${c.slug}/`);
          return (
            <Collapsible.Root key={c.slug} defaultOpen={active}>
              <Collapsible.Trigger className="group flex w-full items-start gap-1.5 rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface-2">
                <ChevronRight className="mt-0.5 size-4 shrink-0 text-subtle transition-transform group-data-[state=open]:rotate-90" />
                <span className={cn("leading-snug", active ? "font-medium text-fg" : "text-muted")}>
                  <span className="mr-1.5 text-subtle">{c.code.slice(1)}.</span>
                  {c.title}
                </span>
              </Collapsible.Trigger>
              <Collapsible.Content>
                <ul className="mb-1.5 ml-[15px] border-l border-border pl-2">
                  <li>
                    <Link
                      href={`/learn/${module.slug}/${c.slug}/`}
                      className={cn(
                        "block rounded-md px-2 py-1 text-xs text-subtle hover:text-fg",
                        pathname === `/learn/${module.slug}/${c.slug}/` && "text-accent",
                      )}
                    >
                      Chapter overview
                    </Link>
                  </li>
                  {c.lessons.map((l) => {
                    const current = pathname === `/learn/${l.path}/`;
                    const Icon = isDone(l.path) ? CheckCircle2 : l.published ? CircleDot : Circle;
                    const content = (
                      <>
                        <Icon
                          className={cn(
                            "mt-[3px] size-3.5 shrink-0",
                            isDone(l.path) ? "text-tip" : l.published ? "text-accent" : "text-border-strong",
                          )}
                          aria-hidden
                        />
                        <span className="leading-snug">{l.title}</span>
                      </>
                    );
                    return (
                      <li key={l.path}>
                        {l.published ? (
                          <Link
                            href={`/learn/${l.path}/`}
                            aria-current={current ? "page" : undefined}
                            className={cn(
                              "flex gap-2 rounded-md px-2 py-1 text-[13px]",
                              current ? "bg-accent-soft font-medium text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
                            )}
                          >
                            {content}
                          </Link>
                        ) : (
                          <Link
                            href={`/learn/${module.slug}/${c.slug}/#${l.path.split("/")[2]}`}
                            className="flex gap-2 rounded-md px-2 py-1 text-[13px] text-subtle hover:text-muted"
                            title="Planned — see the outline"
                          >
                            {content}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Collapsible.Content>
            </Collapsible.Root>
          );
        })}
      </nav>
    </div>
  );
}
