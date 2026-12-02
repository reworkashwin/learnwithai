/** Concentric layers — the onion method, drawn as nested rounded squares. */
export function Logo({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="none" stroke="var(--layer-outer)" strokeWidth="1.6" />
      <rect x="5.5" y="5.5" width="13" height="13" rx="4" fill="none" stroke="var(--layer-mid)" strokeWidth="1.6" />
      <rect x="9.25" y="9.25" width="5.5" height="5.5" rx="1.8" fill="var(--layer-core)" />
    </svg>
  );
}
