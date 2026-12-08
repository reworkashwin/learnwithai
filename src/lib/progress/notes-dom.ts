/** Client-only helpers to find lesson quotes and wrap them for reading. */

const MARK = "mark[data-bj-note]";

export function clearNoteHighlights(root: HTMLElement) {
  root.querySelectorAll(MARK).forEach((el) => {
    const parent = el.parentNode;
    if (!parent) return;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
    parent.normalize();
  });
}

function textNodesIn(root: HTMLElement): Text[] {
  const out: Text[] = [];
  const skip = new Set(["SCRIPT", "STYLE", "PRE", "CODE", "BUTTON", "TEXTAREA", "INPUT"]);
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const p = node.parentElement;
      if (!p) return NodeFilter.FILTER_REJECT;
      if (skip.has(p.tagName)) return NodeFilter.FILTER_REJECT;
      if (p.closest("pre")) return NodeFilter.FILTER_REJECT;
      if (p.closest(MARK)) return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n = walk.nextNode();
  while (n) {
    out.push(n as Text);
    n = walk.nextNode();
  }
  return out;
}

/** Wrap the first case-sensitive match of `quote` in a highlight mark. */
export function highlightQuote(root: HTMLElement, quote: string, noteId: string): boolean {
  const q = quote.trim();
  if (!q) return false;
  for (const text of textNodesIn(root)) {
    const value = text.nodeValue ?? "";
    const i = value.indexOf(q);
    if (i < 0) continue;
    const range = document.createRange();
    range.setStart(text, i);
    range.setEnd(text, i + q.length);
    const mark = document.createElement("mark");
    mark.dataset.bjNote = noteId;
    mark.className =
      "rounded-sm bg-[color-mix(in_oklch,var(--note)_22%,transparent)] ring-1 ring-[color-mix(in_oklch,var(--note)_35%,transparent)]";
    try {
      range.surroundContents(mark);
      return true;
    } catch {
      continue;
    }
  }
  return false;
}

export function scrollToNoteHighlight(root: HTMLElement, noteId: string) {
  const el = root.querySelector(`${MARK}[data-bj-note="${CSS.escape(noteId)}"]`);
  el?.scrollIntoView({ behavior: "smooth", block: "center" });
}

export function selectionInArticle(article: HTMLElement): { quote: string; rect: DOMRect } | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  const quote = range.toString().trim();
  if (!quote) return null;
  if (!article.contains(range.commonAncestorContainer)) return null;

  const anchor =
    range.commonAncestorContainer.nodeType === Node.TEXT_NODE
      ? range.commonAncestorContainer.parentElement
      : (range.commonAncestorContainer as Element);
  if (!anchor || anchor.closest("pre, button, a, input, textarea")) return null;
  if (anchor.closest("pre")) return null;

  return { quote, rect: range.getBoundingClientRect() };
}