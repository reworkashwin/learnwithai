import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <div className="font-mono text-sm text-subtle">404 · NoSuchElementException</div>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">This page isn’t on the map</h1>
      <p className="mt-3 text-muted">The lesson may still be planned, or the link may be wrong.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/roadmap/" className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-fg">
          Open the roadmap
        </Link>
        <Link href="/" className="rounded-lg border border-border px-4 py-2 text-sm">
          Home
        </Link>
      </div>
    </main>
  );
}
