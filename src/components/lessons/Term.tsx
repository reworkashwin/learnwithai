import { term as getTerm, resolveRef } from "@/lib/curriculum";
import { TermPopover } from "./TermPopover";

/** First-use (or reminder) of a glossary term. Validated by content:validate. */
export function Term({ id, children }: { id: string; children?: React.ReactNode }) {
  const t = getTerm(id);
  if (!t) throw new Error(`<Term id="${id}"> is not in the glossary`);
  const intro = t.introducedIn ? resolveRef(t.introducedIn) : undefined;
  return (
    <TermPopover term={t.term} definition={t.definition} introHref={intro?.href} introTitle={intro?.title}>
      {children ?? t.term}
    </TermPopover>
  );
}
