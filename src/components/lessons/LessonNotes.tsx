"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, StickyNote, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/lib/progress/hooks";
import {
  clearNoteHighlights,
  highlightQuote,
  scrollToNoteHighlight,
  selectionInArticle,
} from "@/lib/progress/notes-dom";
import { type LessonNote, useProgress } from "@/lib/progress/store";

type Draft = { id?: string; quote: string; body: string };

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `note-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function NoteDialog({
  open,
  draft,
  onClose,
  onSave,
}: {
  open: boolean;
  draft: Draft | null;
  onClose: () => void;
  onSave: (body: string) => void;
}) {
  const [body, setBody] = useState("");
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open && draft) {
      setBody(draft.body);
      requestAnimationFrame(() => areaRef.current?.focus());
    }
  }, [open, draft]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !draft) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" role="presentation">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close note editor" onClick={onClose} />
      <div
        className="relative z-10 w-full max-w-lg rounded-xl border border-border bg-surface p-5 shadow-lg"
        role="dialog"
        aria-labelledby="note-dialog-title"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="note-dialog-title" className="text-sm font-semibold">
            {draft.id ? "Edit note" : "Add note"}
          </h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-subtle hover:bg-surface-2 hover:text-fg" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-3 text-xs font-medium uppercase tracking-wide text-subtle">Selected text</p>
        <blockquote className="mt-1 max-h-24 overflow-y-auto rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-muted [overflow-wrap:anywhere]">
          {draft.quote}
        </blockquote>
        <label className="mt-4 block text-xs font-medium uppercase tracking-wide text-subtle" htmlFor="note-body">
          Your note
        </label>
        <textarea
          id="note-body"
          ref={areaRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={6}
          placeholder="Type or paste anything you want to remember…"
          className="mt-1 w-full resize-y rounded-lg border border-border bg-bg px-3 py-2 text-[15px] leading-relaxed text-fg outline-none ring-accent focus:ring-2"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm text-muted hover:text-fg">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(body)}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-fg hover:opacity-90"
          >
            Save note
          </button>
        </div>
      </div>
    </div>
  );
}

function useLessonNotes(path: string) {
  const allNotes = useProgress((s) => s.notes);
  const notes = useMemo(() => allNotes.filter((n) => n.lessonPath === path), [allNotes, path]);
  const addNote = useProgress((s) => s.addNote);
  const updateNote = useProgress((s) => s.updateNote);
  const deleteNote = useProgress((s) => s.deleteNote);
  return { notes, addNote, updateNote, deleteNote };
}

function proseRoot(): HTMLElement | null {
  return document.getElementById("lesson-prose");
}

function applyHighlights(root: HTMLElement, notes: LessonNote[]) {
  clearNoteHighlights(root);
  for (const n of notes) highlightQuote(root, n.quote, n.id);
}

function syncToolbarFromSelection(
  root: HTMLElement,
  setToolbar: (value: { quote: string; top: number; left: number } | null) => void,
) {
  const hit = selectionInArticle(root);
  if (!hit) {
    setToolbar(null);
    return;
  }
  const top = Math.max(8, hit.rect.top - 44);
  const left = Math.min(window.innerWidth - 140, Math.max(8, hit.rect.left + hit.rect.width / 2 - 56));
  setToolbar({ quote: hit.quote, top, left });
}

/** Prose container + highlight-to-note UI. Use in place of a bare `#lesson-prose` div. */
export function LessonProseWithNotes({ lessonPath, children }: { lessonPath: string; children: React.ReactNode }) {
  const proseRef = useRef<HTMLDivElement>(null);
  const hydrated = useHydrated();
  const { notes, addNote, updateNote } = useLessonNotes(lessonPath);
  const [toolbar, setToolbar] = useState<{ quote: string; top: number; left: number } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [mountUi, setMountUi] = useState(false);

  const openNew = useCallback((quote: string) => {
    setToolbar(null);
    window.getSelection()?.removeAllRanges();
    setDraft({ quote, body: "" });
  }, []);

  const openEdit = useCallback((note: LessonNote) => {
    setDraft({ id: note.id, quote: note.quote, body: note.body });
  }, []);

  useEffect(() => setMountUi(true), []);

  const syncToolbar = useCallback(() => {
    const root = proseRef.current;
    if (!root) return;
    requestAnimationFrame(() => syncToolbarFromSelection(root, setToolbar));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const root = proseRef.current;
    if (!root) return;
    applyHighlights(root, notes);
  }, [hydrated, notes]);

  useEffect(() => {
    if (!hydrated) return;

    const onUp = () => syncToolbar();
    const onMouseDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("[data-note-toolbar]") || t.closest("[data-note-dialog]")) return;
      const root = proseRef.current;
      if (root && !root.contains(t)) setToolbar(null);
    };

    document.addEventListener("mouseup", onUp);
    document.addEventListener("touchend", onUp);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("touchend", onUp);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [hydrated, syncToolbar]);

  useEffect(() => {
    const onCustom = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail?.id;
      const note = notes.find((n) => n.id === id);
      if (note) openEdit(note);
    };
    window.addEventListener("bj-edit-note", onCustom);
    return () => window.removeEventListener("bj-edit-note", onCustom);
  }, [notes, openEdit]);

  const save = (body: string) => {
    if (!draft) return;
    if (draft.id) updateNote(draft.id, { body });
    else addNote({ id: newId(), lessonPath, quote: draft.quote, body });
    setDraft(null);
  };

  const toolbarNode =
    toolbar &&
    mountUi &&
    createPortal(
      <div
        data-note-toolbar
        className="fixed z-[100] rounded-lg border border-border bg-surface px-1 py-1 shadow-lg ring-1 ring-border"
        style={{ top: toolbar.top, left: toolbar.left }}
        onPointerDown={(e) => e.preventDefault()}
      >
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium hover:bg-surface-2"
          onClick={() => openNew(toolbar.quote)}
        >
          <StickyNote className="size-4 text-accent" />
          Add note
        </button>
      </div>,
      document.body,
    );

  return (
    <>
      {hydrated && (
        <p className="mb-3 text-[13px] leading-snug text-subtle">
          <span className="font-medium text-muted">Lesson notes:</span> drag to highlight a phrase in the lesson body (not code blocks), then click{" "}
          <span className="font-medium text-fg">Add note</span>.
        </p>
      )}
      <div ref={proseRef} id="lesson-prose" className="prose-lesson mt-4">
        {children}
      </div>
      {toolbarNode}
      <div data-note-dialog>
        <NoteDialog open={!!draft} draft={draft} onClose={() => setDraft(null)} onSave={save} />
      </div>
    </>
  );
}

function NoteListItem({
  note,
  onJump,
  onEdit,
  onDelete,
  compact,
}: {
  note: LessonNote;
  onJump: () => void;
  onEdit: () => void;
  onDelete: () => void;
  compact?: boolean;
}) {
  return (
    <li className={cn("rounded-lg border border-border bg-surface", compact ? "p-3" : "p-3")}>
      <button type="button" onClick={onJump} className="w-full text-left">
        <p className="line-clamp-2 text-[13px] italic text-muted">"{note.quote}"</p>
        {note.body ? (
          <p className={cn("mt-1 text-[13px] text-fg [overflow-wrap:anywhere]", compact ? "line-clamp-3" : "line-clamp-4")}>
            {note.body}
          </p>
        ) : (
          <p className="mt-1 text-[13px] text-subtle">Empty note</p>
        )}
      </button>
      <div className="mt-2 flex gap-1">
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-subtle hover:bg-surface-2 hover:text-fg"
        >
          <Pencil className="size-3" /> Edit
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-subtle hover:bg-surface-2 hover:text-danger"
        >
          <Trash2 className="size-3" /> Delete
        </button>
      </div>
    </li>
  );
}

export function LessonNotesAside({ lessonPath }: { lessonPath: string }) {
  const hydrated = useHydrated();
  const { notes, deleteNote } = useLessonNotes(lessonPath);

  if (!hydrated) return null;

  const jump = (id: string) => {
    const root = proseRoot();
    if (root) scrollToNoteHighlight(root, id);
  };

  const edit = (id: string) => window.dispatchEvent(new CustomEvent("bj-edit-note", { detail: { id } }));

  return (
    <div className="mt-8">
      <div className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">Your notes</div>
      <p className="mb-2 text-[11px] leading-snug text-subtle">
        Highlight lesson text (not code blocks), then click <span className="font-medium text-fg">Add note</span> above the selection. Saved only in this browser.
      </p>
      {notes.length === 0 ? (
        <p className="text-[13px] text-subtle">No notes on this lesson yet.</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((n) => (
            <NoteListItem
              key={n.id}
              note={n}
              onJump={() => jump(n.id)}
              onEdit={() => edit(n.id)}
              onDelete={() => deleteNote(n.id)}
              compact
            />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Mobile / narrow: list above lesson footer when notes exist. */
export function LessonNotesInline({ lessonPath }: { lessonPath: string }) {
  const hydrated = useHydrated();
  const { notes, deleteNote } = useLessonNotes(lessonPath);

  if (!hydrated || notes.length === 0) return null;

  const jump = (id: string) => {
    const root = proseRoot();
    if (root) scrollToNoteHighlight(root, id);
  };
  const edit = (id: string) => window.dispatchEvent(new CustomEvent("bj-edit-note", { detail: { id } }));

  return (
    <section aria-labelledby="your-notes" className="mt-10 xl:hidden">
      <h2 id="your-notes" className="text-sm font-semibold uppercase tracking-[0.08em] text-subtle">
        Your notes
      </h2>
      <ul className="mt-3 space-y-2">
        {notes.map((n) => (
          <NoteListItem
            key={n.id}
            note={n}
            onJump={() => jump(n.id)}
            onEdit={() => edit(n.id)}
            onDelete={() => deleteNote(n.id)}
          />
        ))}
      </ul>
    </section>
  );
}
